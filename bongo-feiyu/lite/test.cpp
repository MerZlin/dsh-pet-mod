#include "feiyu.cpp"
#include <cassert>
#include <chrono>
#include <iostream>
#include <psapi.h>
#include "pose_demo.h"
#include "seam_test.h"

static size_t residentKiB(){
    PROCESS_MEMORY_COUNTERS info{};
    assert(GetProcessMemoryInfo(GetCurrentProcess(),&info,sizeof(info)));
    return info.WorkingSetSize/1024;
}

static void checkInputStats(){
    Keys down{}, previous{};
    uint64_t keys=0,clicks=0;
    down['A']=down[VK_LSHIFT]=down[VK_SHIFT]=true;
    down[VK_LBUTTON]=down[VK_RBUTTON]=true;
    assert(countInputEdges(down,previous,keys,clicks));
    assert(keys==2 && clicks==2);
    assert(!countInputEdges(down,previous,keys,clicks));
    down={};
    assert(!countInputEdges(down,previous,keys,clicks));
    down['B']=down[VK_SHIFT]=true;
    assert(countInputEdges(down,previous,keys,clicks));
    assert(keys==3 && clicks==2);
}

static void checkScaling(){
    uint32_t src[4]={
        premulColor(255,0,0,255),premulColor(0,255,0,255),
        premulColor(0,0,255,255),premulColor(255,255,255,255)
    };
    std::vector<uint32_t> dst(16);
    ScaleMap map;
    map.prepare(2,2,4,4);
    map.apply(src,dst.data());
    assert(dst[0]==src[0] && dst[3]==src[1] && dst[12]==src[2] && dst[15]==src[3]);
    map.prepare(2,2,1,1);
    map.apply(src,dst.data());
    assert((dst[0]>>24)==255);
    map.prepare(2,2,3,3);
    map.apply(src,dst.data());
    assert(dst.size()==16);
}

static void checkStatsOverlay(){
    std::vector<uint32_t> pixels(W*H,0xffffffffu), before=pixels;
    TextMask mask;
    int left=10, top=8;
    drawStatsOverlay(pixels.data(),W,H,100,L"键盘 12\n鼠标 34",mask);
    assert(pixels!=before);
    assert(mask.w>0 && mask.h>0);
    // Vertical list sits at top-right; the top-left half is untouched.
    assert(pixels[size_t(top)*W+left]==0xffffffffu);
    bool rightChanged=false;
    for(int y=0;y<80;++y){
        for(int x=0;x<W/2;++x)
            assert(pixels[size_t(y)*W+x]==before[size_t(y)*W+x]);
        for(int x=W/2;x<W;++x)
            if(pixels[size_t(y)*W+x]!=before[size_t(y)*W+x]) rightChanged=true;
    }
    assert(rightChanged);
    drawStatsOverlay(before.data(),W,H,100,L"键盘 12\n鼠标 34",mask);
    assert(pixels==before);
    int width=mask.w;
    drawStatsOverlay(pixels.data(),W,H,100,L"键盘 12\n鼠标 34",mask);
    assert(mask.w==width);
    std::vector<uint32_t> big(765*443,0xffffffffu);
    TextMask scaled;
    drawStatsOverlay(big.data(),765,443,125,L"键盘 7\n鼠标 8",scaled);
    assert(scaled.scalePercent==125 && scaled.w>0 && scaled.h>0);
    // Two rows are taller than a single row would be.
    assert(scaled.h>28);
}

static void checkBreath(const Json::Value& cfg) {
    Model m(cfg);
    Keys k{};
    assert(m.bodyShifts[16].x==m.body.x && m.bodyShifts[16].y==m.body.y-2);
    assert(m.bodyShifts[16].w==m.body.w && m.bodyShifts[16].h==m.body.h+4);
    for(int j=0;j<m.body.h;++j)
        for(int i=0;i<m.body.w;++i)
            assert(m.bodyShifts[16].pixels[(j+2)*m.body.w+i]==m.body.data[j*m.body.w+i]);
    assert(m.advance(k,58,0));
    assert(!m.advance(k,58,16));
    assert(m.advance(k,58,32));
    Model b(cfg);
    int last=0, maxStep=0, changes=0, first250=0;
    std::vector<int> seen;
    for(int t=0;t<=4000;t+=16){
        bool changed=b.advance(k,58,t);
        int q=b.state.dy8;
        if(changed && t){
            ++changes;
            maxStep=std::max(maxStep,std::abs(q-last));
        }
        if(t<=250 && std::find(seen.begin(),seen.end(),q)==seen.end()){
            seen.push_back(q);
            ++first250;
        }
        if(t==1000) assert(q==-16);
        if(t==2000) assert(q==0);
        if(t==3000) assert(q==16);
        if(t==4000) assert(q==0);
        last=q;
    }
    assert(first250>=5);
    assert(changes>=55);
    assert(maxStep<=1);
}

static void checkKeyboardHandsBreathe(const Json::Value& cfg){
    Model m(cfg);
    Keys k{};
    std::vector<uint32_t> a(W*H),b(W*H);
    assert(m.advance(k,58,0));
    m.paint(a.data());
    assert(m.advance(k,58,1000));
    m.paint(b.data());
    bool handChanged=false;
    for(int y=147+deskY;y<246+deskY && !handChanged;++y)
        for(int x=350;x<456;++x)
            if(a[size_t(y)*W+x]!=b[size_t(y)*W+x]){handChanged=true;break;}
    assert(handChanged);
    // Resting palms and their feathered shadows float up to y=302.
    assert(std::equal(a.begin()+W*(304+deskY),a.end(),b.begin()+W*(304+deskY)));
}

// Exercise all ordered pairs including home and repeated taps. A property
// check on the in-between poses catches fold singularities missed by the
// screenshots of static keys.
template<size_t N>
static size_t checkPaths(const Point (&dest)[N],int side){
    size_t count=0;
    for(size_t from=0;from<N;++from){
        for(size_t to=0;to<N;++to){
            HandMotion hand;
            hand.sample(int(from)-1,dest,0);
            hand.sample(int(from)-1,dest,80);
            if(from==to && from) hand.sample(-1,dest,104);
            for(uint64_t dt=0;dt<=128;dt+=4){
                auto visible=hand.sample(int(to)-1,dest,108+dt);
                assert(visible.lift>=0 && visible.lift<=8);
                for(double breath:{-2.,0.,2.}){
                    auto palm=visible.position(breath);
                    auto arm=solveArm(side,palm,false,breath);
                    // The elbow is now an actual point on a continuous
                    // sleeve, not the start of a rescaled arm texture.
                    Point elbow=arm.fore.origin;
                    assert(std::abs(distanceOf(arm.upper.origin,elbow)-30*arm.upper.scale)<.0001);
                    const double upper=distanceOf(arm.upper.origin,elbow);
                    const double fore=distanceOf(elbow,arm.wrist.origin);
                    assert(std::abs(upper/(upper+fore)-.4)<1e-6);
                    assert(upper>10 && upper<44);
                    assert(distanceOf(elbow,arm.wrist.origin)>=11.999 && distanceOf(elbow,arm.wrist.origin)<66.);
                    assert(std::abs(arm.wrist.yaw-arm.fore.yaw)<.381);
                    assert(std::abs(arm.wrist.yaw)<=1.0351);
                    assert(std::abs(distanceOf(palm,arm.wrist.origin)-19)<.0001);
                    assert((elbow.x-300)*side>38.);
                    assert(std::abs(distanceOf(elbow,arm.wrist.origin)-24*arm.fore.scale)<.0001);
                    assert(distanceOf(arm.upper.origin,palm)<120);
                    assert(palm.y>240 && palm.y<323);
                    ++count;
                }
            }
            assert(hand.visible.palm==dest[to] && hand.visible.lift==0);
        }
    }
    return count;
}
static void checkHandMotion(const Json::Value& cfg){
    Model m(cfg);
    Keys k{};
    const Point* goals=m.standard?handGoals:lefthandGoals;
    auto home=goals[0];
    auto sample=[&](uint64_t at){
        m.advance(k,58,at);
        assert(bool(m.state.lights)==bool(k['A'] || k['Q'] || k['L']));
        return m.state.leftPose;
    };
    assert(sample(0).palm==home);
    k['A']=true;
    auto start=sample(10);
    int a=m.state.left;
    assert(a>=0 && start.lift>0 && start.pressure<.2);
    k={};
    auto early=sample(18);
    assert(m.state.left<0 && early.lift>start.lift && early.pressure>start.pressure);
    // Even when the latest physical sample has already cleared, land once.
    auto landed=sample(80);
    assert(landed.palm==goals[1+a] && landed.pressure==1 && landed.lift==0);
    assert(sample(91)==landed);
    auto release=sample(99);
    assert(release.pressure<1 && release.lift>0);
    assert(sample(225).palm==home);
    k['A']=true;
    sample(300);
    assert(sample(380)==landed);
    assert(sample(500)==landed);
    k={};
    auto departing=sample(510);
    assert(departing.pressure>0);
    auto before=sample(530);
    k['Q']=true;
    auto redirect=sample(535);
    assert(m.state.left!=a && m.state.left>=0);
    assert(distanceOf(before.palm,redirect.palm)<6);
    auto onQ=sample(620);
    assert(onQ.palm==goals[1+m.state.left]);
    k['A']=true;
    auto onA=sample(625);
    assert(m.state.left==a && distanceOf(onA.palm,onQ.palm)<6);
    if(!m.standard) k['L']=true;
    sample(649);
    assert(m.state.leftPose.lift>0);
    if(!m.standard) assert(m.state.right>=0 && m.state.rightPose.lift>0);
    sample(725);
    assert(m.state.leftPose==landed);
    if(!m.standard) assert(m.state.rightPose.palm==righthandGoals[m.state.right+1]);
    // A breath moves both shoulders while the painted fingertips stay planted.
    std::vector<uint32_t> up(W*H),down(W*H);
    sample(1000);
    m.paint(up.data());
    sample(3000);
    m.paint(down.data());
    assert(up!=down);
    for(Point p:{m.state.leftPose.palm,m.standard?m.state.grip:m.state.rightPose.palm}){
        for(int y=int(p.y)+deskY-1;y<int(p.y)+deskY+12;++y)
            for(int x=int(p.x)-8;x<int(p.x)+8;++x) assert(up[y*W+x]==down[y*W+x]);
    }
    k={};
    sample(3001);
    assert(sample(3150).palm==home);
    assert(m.leftMotion.stage==HandMotion::Rest && m.rightMotion.stage==HandMotion::Rest);
}

static void checkMotion(const Json::Value& cfg) {
    Model m(cfg);
    std::vector<uint32_t> before(W*H), after(W*H);
    Keys k{};
    assert(m.advance(k,58,0));
    m.paint(before.data());
    assert(!m.advance(k,58,10));
    assert(m.advance(k,58,1000));
    m.paint(after.data());
    assert(before!=after);
    assert(std::equal(before.begin()+W*(304+deskY),before.end(),after.begin()+W*(304+deskY)));
    // Compare the blink and its recovery at equal breathing offsets.
    assert(m.advance(k,58,1750) && m.state.frame==2);
    m.paint(before.data());
    m.advance(k,58,1900);
    assert(m.state.frame==0);
    m.paint(after.data());
    assert(!std::equal(before.begin()+W*165,before.begin()+W*202,after.begin()+W*165));
    for(int face=0;face<4;face++){
        const uint64_t start=4000+face*4000;
        k={}; k[VK_MENU]=k['1'+face]=true;
        m.advance(k,58,start);
        m.paint(before.data());
        m.advance({},58,start+400);
        m.paint(after.data());
        assert(m.state.face==face && m.state.frame>0);
        assert(before!=after);
        m.advance({},58,start+2800);
        assert(m.state.face==face);
    }
    m.chooseFace(-1);
    assert(m.advance({},58,22000) && m.state.face==-1);
    for(int face=0;face<4;face++){
        m.chooseFace(face);
        assert(m.advance({},58,23000+face*100) && m.state.face==face);
    }
}

static void checkScaleInput(){
    assert(MIN_SCALE==50 && MAX_SCALE==200);
    assert(parseScalePercent(L"125")==125);
    assert(parseScalePercent(L" 75% ")==75);
    assert(parseScalePercent(L"200")==200);
    assert(parseScalePercent(L"49")==49);
    assert(parseScalePercent(L"0")==0);
    assert(parseScalePercent(L"abc")==-1);
    assert(parseScalePercent(L"12a")==-1);
    assert(parseScalePercent(L"")==-1);
    assert(parseScalePercent(L"12345")==-1);
    assert(validScale(50) && validScale(200) && !validScale(49) && !validScale(201));
    assert(hotkeyText(MOD_CONTROL|MOD_ALT,'H')==L"Ctrl+Alt+H");
    assert(hotkeyText(MOD_CONTROL|MOD_SHIFT|MOD_WIN,'K')==L"Ctrl+Shift+Win+K");
    assert(hotkeyText(0,0)==L"未设置");
}

// Locate the visible wheel in the final composition, not in the source layer.
static bool checkGrip(const Json::Value& cfg,Look look){
    Model m(cfg,look);
    auto theme=look.theme();
    int wheel=theme.empty()?0x4d8eff:look.dragon()?0x9970e9:theme=="nightcat/"?0x81e2ff:0xffbd56;
    auto isWheel=[wheel](unsigned c){
        for(int shift:{0,8,16})
            if(std::abs(int(c>>shift&255)-(wheel>>shift&255))>=18) return false;
        return true;
    };
    std::vector<uint32_t> pixels(W*H);
    std::vector<uint32_t> background(W*H,m.desktop?0u:0xffffffffu);
    m.body.draw(background.data());
    m.deck.draw(background.data());
    double worst=0,axisWorst=0,axisSum=0;
    int lost=0;
    for(int pose=0;pose<117;++pose){
        assert(m.gripAt((pose%13)/12.,(pose/13)/8.)==m.offsets[pose]);
        m.advance({},pose);
        m.paint(pixels.data());
        const auto& off=cfg["standard"]["mouse_offsets"][pose];
        double x=196+off[0].asInt(),y=deskY+281+off[1].asInt(),sx=0,sy=0,n=0;
        double xx=0,xy=0,yy=0;
        for(int j=int(y)+6;j<y+34;j++) for(int i=int(x)-28;i<x+8;i++){
            auto c=pixels[j*W+i];
            if(isWheel(c)){
                double a=i+.5-x,b=j+.5-y;
                sx+=a; sy+=b; n++;
                xx+=a*a; xy+=a*b; yy+=b*b;
            }
        }
        if(n<6){++lost;continue;}
        const auto unpressed=pixels;
        for(int i=0;i<3;++i){
            Keys keys{};
            for(int key:m.buttons[i]) keys[key]=true;
            m.advance(keys,pose);
            assert(m.state.buttons==(1u<<i));
            m.paint(pixels.data());
            assert(unpressed!=pixels);
            // A visible finger overlay is required in addition to shell lights.
            auto noFinger=background;
            auto right=solveArm(-1,m.state.grip,true,0);
            auto left=solveArm(1,m.state.leftPose.palm,false,0);
            m.art.drawMouse(noFinger.data(),right,m.state.buttons);
            m.art.drawContact(noFinger.data(),left,0);
            m.art.drawBoth(noFinger.data(),right,left,0,0,true,0,0);
            assert(noFinger!=pixels);
            if(look.index){
                drawPart(noFinger.data(),m.art.fingers[i],{right.palm,right.wrist.yaw},-1);
                assert(noFinger==pixels);
            }else{
                // Replacing the whole palm should move just the selected
                // digit. Nothing above the cuff can change during a click.
                int changed=0;
                for(int v=0;v<H;++v)for(int u=0;u<W;++u){
                    if(noFinger[v*W+u]==pixels[v*W+u])continue;
                    double px=u+.5-x,py=v+.5-y;
                    double along=px*std::sin(right.wrist.yaw)+py*std::cos(right.wrist.yaw);
                    // The bent fingertips extend 20.5 px in front of the pivot.
                    // Ignore tiny Lanczos ringing beyond the ink but check every
                    // affected sample against the complete finger footprint.
                    const auto a=noFinger[v*W+u],b=pixels[v*W+u];
                    int delta=0;
                    for(int k:{0,8,16,24})delta=std::max(delta,std::abs(int((a>>k)&255)-int((b>>k)&255)));
                    assert(along>=-4 && along<=24.);
                    if(delta<=3)continue;
                    assert(along>=-3 && along<=22.2);
                    ++changed;
                }
                assert(changed>8);
            }
            // A click may light the shell, but the wheel must stay in place.
            assert(isWheel(pixels[int(y+sy/n)*W+int(x+sx/n)]));
        }
        // The wheel itself is an ellipse. Estimate its major axis separately
        // from its centre, using the central second moments of the fill.
        const double hand=solveArm(-1,{x,y-deskY},true,0).wrist.yaw;
        const double axis=.5*std::atan2(2*(xy-sx*sy/n),yy-xx+(sx*sx-sy*sy)/n);
        const double error=std::abs(std::remainder(axis-hand,3.14159265))*180/3.14159265;
        axisWorst=std::max(axisWorst,error);
        axisSum+=error;
        double diff=std::abs(std::atan2(sx,sy)-hand);
        worst=std::max(worst,diff*180/3.14159265);
    }
    std::cout<<"wheel: lost="<<lost<<" max angle error="<<worst<<std::endl;
    std::cout<<"wheel axis: mean="<<axisSum/117<<" worst="<<axisWorst<<std::endl;
    if(worst>=3 || axisWorst>=5 || axisSum/117>=1.6 || lost) return false;
    if(look.index) return true;
    bool clean=true;
    for(int j=210+deskY;j<240+deskY;++j) for(int i=204;i<240;++i)
        if(m.body.data[(j-m.body.y)*m.body.w+i-m.body.x]==0xff334483u) clean=false;
    std::cout<<"fixed shoulder removed="<<clean<<std::endl;
    return clean;
}

int main(int argc, char** argv){
    if(argc==2 && std::string(argv[1])=="--arms") recordHandDemo();
    size_t coverage=checkPaths(handGoals,1)+checkPaths(lefthandGoals,1)+checkPaths(righthandGoals,-1);
    std::cout<<"arm path samples="<<coverage<<std::endl;
    // Guard the projected proportions at rest as well as the full reach limits.
    auto checkRest=[](int side, Point palm, bool grip){
        const auto arm=solveArm(side,palm,grip,0);
        const double upper=distanceOf(arm.upper.origin,arm.fore.origin);
        const double fore=distanceOf(arm.fore.origin,arm.wrist.origin);
        assert(std::abs(upper/(upper+fore)-.4)<1e-6);
        assert(arm.palm==palm);
    };
    checkRest(-1,{193,281},true);
    checkRest(1,{366.5,278},false);
    checkRest(-1,{228,268},false);
    checkRest(1,{368,277},false);
    bool grip=true;
    assert(std::size(wardrobe)==9);
    bool skins=true;
    for(const auto& w:wardrobe){
        Json::Value ui;
        ui["outfit"]=w.key;
        Look look(ui);
        skins=skins && ids.count(look.prefix()+"motion/body") && wardrobe[look.index].key==w.key;
    }
    std::cout<<"all outfits="<<skins<<std::endl;
    std::ofstream gallery("looks.bgra",std::ios::binary);
    std::vector<uint32_t> current(W*H),previous,first;
    for(int mode:{1,2}){
        auto cfg=config(mode==1?"config_standard.json":"config_keyboard.json");
        for(const auto& item:wardrobe){
            Json::Value ui;
            ui["outfit"]=item.key;
            for(bool purple:{false,true}){
                ui["gptPurpleEyes"]=purple;
                Look look(ui);
                if(purple && !look.dragon()) continue;
                if(mode==1 && !purple) grip=checkGrip(cfg,look) && grip;
                auto start=std::chrono::steady_clock::now();
                Model sample(cfg,look);
                auto built=std::chrono::steady_clock::now();
                sample.advance({},58);
                sample.paint(current.data());
                assert(current!=previous);
                previous=current;
                first=current;
                // Freeze breathing to isolate eyelid motion and exact recovery.
                if(look.index){
                    const auto saved=sample.state;
                    assert(sample.blinks.size()==2);
                    for(int frame:{1,2,1,0}){
                        sample.state.frame=frame;
                        sample.paint(current.data());
                        assert((current==first)==(frame==0));
                        for(int y=0;y<H;++y)for(int x=0;x<W;++x){
                            if(current[y*W+x]!=first[y*W+x])
                                assert(y>=136 && y<206 && ((x>=204 && x<297)||(x>=303 && x<396)));
                        }
                    }
                    sample.state=saved;
                }
                auto save=[&](){
                    gallery.write(reinterpret_cast<const char*>(current.data()),W*H*4);
                };
                save();
                for(int f=0;f<4;++f){
                    sample.chooseFace(f);
                    sample.advance({},58,4000*(f+1));
                    sample.paint(current.data());
                    assert(current!=first);
                    save();
                    sample.advance({},58,4000*(f+1)+400);
                    sample.paint(current.data());
                    assert(current!=first);
                }
                sample.chooseFace(-1);
                sample.advance({},58,24000);
                sample.paint(current.data());
                assert(current==first);
                for(int pose:{0,12,104,116}){
                    Keys k{};
                    if(mode==1) k[pose==0?1:pose==12?2:5]=true;
                    else k['A']=k['L']=true;
                    sample.advance(k,pose,25000+pose*100);
                    sample.advance(k,pose,25080+pose*100);
                    sample.paint(current.data());
                    save();
                }
                std::cout<<item.key<<" mode="<<mode<<" load us="<<std::chrono::duration_cast<std::chrono::microseconds>(built-start).count()<<" rssKiB="<<residentKiB()<<std::endl;
            }
        }
    }
    gallery.close();
    assert(Look(Json::Value("invalid")).index==0);
    Json::Value unknown;
    unknown["outfit"]="future";
    unknown["gptPurpleEyes"]="wrong type";
    assert(Look(unknown).index==0 && !Look(unknown).purple);
    if(!grip || !skins) return 8;
    DailyCounts counts;
    counts.daily["2026-12-17"]={123,45};
    assert(counts.selectDay("2026-12-17"));
    assert(counts.keyCount==123 && counts.clickCount==45);
    assert(counts.selectDay("2026-12-18"));
    assert(!counts.keyCount && !counts.clickCount);
    assert(!counts.selectDay("2026-12-18"));
    assert(counts.daily.at("2026-12-17").first==123);
    checkInputStats();
    checkScaling();
    checkStatsOverlay();
    checkScaleInput();
    std::vector<uint32_t> pixels(W*H);
    std::ofstream frames("samples.bgra",std::ios::binary);
    for(int mode:{1,2}){
        auto cfg=config(mode==1?"config_standard.json":"config_keyboard.json");
        Model m(cfg);
        assert(m.standard==(mode==1));
        checkMotion(cfg);
        checkBreath(cfg);
        checkHandMotion(cfg);
        for(size_t i=0;i<std::size(wardrobe);++i){
            Look look;look.index=int(i);
            checkDeleteReach(cfg,look);
        }
        if(!m.standard) checkKeyboardHandsBreathe(cfg);
        auto sample=[&](){
            m.paint(pixels.data());
            frames.write(reinterpret_cast<const char*>(pixels.data()),W*H*4);
        };
        assert(m.advance({},58));
        assert(!m.advance({},58));
        sample();
        uint64_t clock=0;
        for(size_t i=0;i<m.lights.size();++i){
            Keys k{};
            for(int vk:m.lights[i].combo) k[vk]=true;
            m.advance(k,58,clock);
            assert(m.state.lights==(uint64_t(1)<<i));
            assert((mode==1 || i>=15 ? m.state.left:m.state.right)==int(mode==1?i:i%15));
            if(mode==2) assert((m.state.left<0)!=(m.state.right<0));
            for(uint64_t step:{0,16,32,72}){
                m.advance(k,58,clock+step);
                auto p=mode==1 || i>=15 ? m.state.leftPose:m.state.rightPose;
                const auto* goals=mode==1?handGoals:i>=15?lefthandGoals:righthandGoals;
                if(step<40) assert(p.lift>0 && p.pressure>0 && p.pressure<1);
                else assert(p.lift==0 && p.pressure==1 && p.palm==goals[1+(mode==1?i:i%15)]);
                m.paint(pixels.data());
            }
            m.advance({},58,clock+96);
            assert(m.state.left==-1 && m.state.right==-1 && !m.state.lights);
            clock+=240;
            m.advance({},58,clock);
            assert(m.leftMotion.stage==HandMotion::Rest && m.rightMotion.stage==HandMotion::Rest);
        }
        if(mode==2){
            std::ofstream taps("taps.bgra",std::ios::binary);
            for(int mask:{0,1,2,3}){
                Keys tap{};
                tap['A']=mask&2; tap['L']=mask&1;
                m.advance(tap,58,clock);
                m.advance(tap,58,clock+80);
                assert((m.state.left>=0)==bool(mask&2));
                assert((m.state.right>=0)==bool(mask&1));
                m.paint(pixels.data());
                taps.write(reinterpret_cast<const char*>(pixels.data()),W*H*4);
                m.advance({},58,clock+104);
                clock+=240;
                m.advance({},58,clock);
            }
        }
        if(mode==2 && argc==2 && std::string(argv[1])=="--demo"){
            std::ofstream demo("expressions.bgra",std::ios::binary);
            Model scene(config("config_keyboard.json"));
            for(int t=0;t<10000;t+=50){
                Keys input{};
                if(t>=2200 && (t-2200)%1800==0) scene.chooseFace((t-2200)/1800);
                if(t%1800>=600 && t%1800<800) input['L']=true;
                if(t%1800>=900 && t%1800<1100) input['A']=true;
                scene.advance(input,58,t);
                scene.paint(pixels.data());
                demo.write(reinterpret_cast<const char*>(pixels.data()),W*H*4);
            }
        }
        Keys k{};
        k['Q']=true;
        m.advance(k,58);
        int first=m.state.left;
        k['P']=true;
        m.advance(k,58);
        if(mode==1) assert(m.state.left!=first);
        else assert(m.state.left==first && m.state.right>=0);
        m.advance(k,58,80);
        sample();
        k['P']=false;
        m.advance(k,58);
        assert(m.state.left==first && m.state.right==-1);
        for(int i=0;i<4;i++){
            k={}; k[VK_MENU]=k['1'+i]=true;
            m.advance(k,58); m.advance({},58);
            assert(m.state.face==i);
            m.paint(pixels.data());
        }
        m.advance(k,58); // Press Alt+4 again to toggle; holding it must not retrigger.
        assert(m.state.face==-1);
        m.advance(k,58);
        assert(m.state.face==-1);
        m.advance({},58);
        m.advance(k,58);
        assert(m.state.face==3);
        k={}; k[VK_MENU]=k['0']=true;
        m.advance(k,58);
        assert(m.state.face==-1);
        for(int i=0;i<117;++i){
            k={}; k[1]=k[2]=k[5]=true;
            m.advance(k,i);
            assert(m.state.buttons==(mode==1?7u:0u));
            m.paint(pixels.data());
        }
        auto rss=residentKiB();
        auto before=std::chrono::steady_clock::now();
        for(int i=0;i<3000;++i){
            k={}; k['A'+i%26]=true; k[1]=i%2;
            m.advance(k,i%117,i*16);
            m.paint(pixels.data());
        }
        auto elapsed=std::chrono::steady_clock::now()-before;
        std::cout<<"mode="<<mode<<" us/frame="<<std::chrono::duration<double,std::micro>(elapsed).count()/3000<<" working set KiB after coverage="<<rss
                 <<" after 3000 frames="<<residentKiB()<<"\n";
    }
    return 0;
}
