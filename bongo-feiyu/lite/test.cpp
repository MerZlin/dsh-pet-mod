#include "feiyu.cpp"
#include <cassert>
#include <iostream>
#include <psapi.h>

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
    for(int y=147;y<246 && !handChanged;++y)
        for(int x=350;x<456;++x)
            if(a[size_t(y)*W+x]!=b[size_t(y)*W+x]){handChanged=true;break;}
    assert(handChanged);
    assert(std::equal(a.begin()+W*300,a.end(),b.begin()+W*300));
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
    assert(std::equal(before.begin()+W*270,before.end(),after.begin()+W*270));
    // Compare the blink and its recovery at equal breathing offsets.
    assert(m.advance(k,58,1750) && m.state.frame==2);
    m.paint(before.data());
    m.advance(k,58,1900);
    assert(m.state.frame==0);
    m.paint(after.data());
    assert(!std::equal(before.begin()+W*150,before.begin()+W*180,after.begin()+W*150));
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

int main(int argc, char** argv){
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
        if(!m.standard) checkKeyboardHandsBreathe(cfg);
        auto sample=[&](){
            m.paint(pixels.data());
            frames.write(reinterpret_cast<const char*>(pixels.data()),W*H*4);
        };
        assert(m.advance({},58));
        assert(!m.advance({},58));
        sample();
        Keys tapKey{};
        tapKey['A']=true;
        m.advance(tapKey,58,100);
        assert(m.state.reachLeft>0);
        m.advance(tapKey,58,150);
        assert(m.state.reachLeft==0);
        m.advance({},58,190);
        for(size_t i=0;i<m.lights.size();++i){
            Keys k{};
            for(int vk:m.lights[i].combo) k[vk]=true;
            m.advance(k,58);
            assert(m.state.lights==(uint64_t(1)<<i));
            assert((mode==1 || i>=15 ? m.state.left:m.state.right)==int(mode==1?i:i%15));
            if(mode==2) assert((m.state.left<0)!=(m.state.right<0));
            m.paint(pixels.data());
            m.advance({},58);
            assert(m.state.left==-1 && m.state.right==-1 && !m.state.lights);
        }
        if(mode==2){
            std::ofstream taps("taps.bgra",std::ios::binary);
            for(int mask:{0,1,2,3}){
                Keys tap{};
                tap['A']=mask&2; tap['L']=mask&1;
                m.advance(tap,58);
                assert((m.state.left>=0)==bool(mask&2));
                assert((m.state.right>=0)==bool(mask&1));
                m.paint(pixels.data());
                taps.write(reinterpret_cast<const char*>(pixels.data()),W*H*4);
            }
            m.advance({},58);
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
        m.advance(k,58,48);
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
        for(int i=0;i<3000;++i){
            k={}; k['A'+i%26]=true; k[1]=i%2;
            m.advance(k,i%117,i*16);
            m.paint(pixels.data());
        }
        std::cout<<"mode="<<mode<<" working set KiB after coverage="<<rss
                 <<" after 3000 frames="<<residentKiB()<<"\n";
    }
    return 0;
}
