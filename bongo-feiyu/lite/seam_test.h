// Regression for the inward reach over the desk. Render the actual
// cutout at the same subpixel position, then inspect visible fabric only.
// Transparent pixels and a shadow can never fake an attachment.
#pragma once

static void checkDeleteReach(const Json::Value& cfg, Look look){
    Model model(cfg,look);
    assert(model.art.cover.size()==1);
    std::vector<uint32_t> sleeve(W*H),trim(W*H),full(W*H);
    int probes=0,minWidth=100,minCore=100;
    std::vector<uint32_t> fabricOnly(W*H);
    int gripSamples=0;
    double hidden=0;
    auto sample=[&](int side,const HandPose& hand,bool grip=false) {
        int dy8=model.state.dy8;
        double dy=dy8/8.;
        ArmPose r=solveArm(side,hand.position(dy),grip,dy);
        const Point a=r.upper.origin;
        // Test the shoulder on the rendered torso, including breathing offset.
        const auto& torso=model.bodyShifts[16+dy8];
        const int ax=int(a.x)-torso.x, ay=int(a.y)+deskY-torso.y;
        assert(ax>=0 && ax<torso.w && ay>=0 && ay<torso.h);
        assert((torso.pixels[ay*torso.w+ax]>>24)>200);
        const double upper=distanceOf(a,r.fore.origin),fore=distanceOf(r.fore.origin,r.wrist.origin);
        assert(std::abs(upper/(upper+fore)-.4)<1e-6);
        const Point e{a.x+std::sin(r.upper.yaw)*r.upper.scale*30,
                      a.y+std::cos(r.upper.yaw)*r.upper.scale*30};
        std::fill(sleeve.begin(),sleeve.end(),0);
        std::fill(trim.begin(),trim.end(),0);
        fabric::draw(sleeve.data(),r,side,model.art.palette);
        std::copy(sleeve.begin(),sleeve.end(),fabricOnly.begin());
        drawPart(fabricOnly.data(),model.art.hand(grip,0,hand.contact()),r.wrist,side);
        model.art.drapeOver(trim.data(),r,r,dy8);
        for(int y=deskY+180;y<deskY+266;++y)for(int x=198;x<408;++x){
            int i=y*W+x;
            if(trim[i]>>24) sleeve[i]=mixPremul(sleeve[i],0,int(trim[i]>>24)+1);
        }
        drawPart(sleeve.data(),model.art.hand(grip,0,hand.contact()),r.wrist,side);
        // Sample chords through the rotating joint, rather than the axis
        // aligned sprite bounds. A visible strand must run through each.
        auto measure=[&](Point p,Point q,bool nearShoulder){
            double length=distanceOf(p,q);
            int n=std::max(1,int(std::ceil(length)));
            double nx=(q.y-p.y)/length,ny=(p.x-q.x)/length;
            for(int j=0;j<=n;++j){
                Point center=between(p,q,double(j)/n);
                int width=0,core=0,solid=0,solidCore=0,covered=0;
                for(int i=-19;i<=19;++i){
                    int x=int(center.x+nx*i),y=deskY+int(center.y+ny*i);
                    assert(x>=0 && x<W && y>=0 && y<H);
                    if((fabricOnly[W*y+x]>>24)>185){
                        ++solid;
                        if(std::abs(i)<=6)++solidCore;
                        if((sleeve[W*y+x]>>24)<=185){
                            // A partially filtered edge can fall below the
                            // threshold even with less than 25% occlusion.
                            auto alpha=trim[W*y+x]>>24;
                            assert(alpha>0);
                            assert((fabricOnly[W*y+x]>>24)<=(sleeve[W*y+x]>>24)+alpha+1);
                            ++covered;
                        }
                    }
                    if((sleeve[W*y+x]>>24)>185){
                        ++width;
                        if(std::abs(i)<=6) ++core;
                    }
                }
                // Test the full sleeve first, including the intentionally
                // hidden part beneath the front locks. No gaps are permitted.
                assert(solid>=(nearShoulder?14:19) && solidCore>=10);
                if(nearShoulder && (width<10 || core<3)){
                    // Only the original hair/strap mask may hide the seam.
                    if(distanceOf(center,a)>19) std::cerr<<wardrobe[look.index].key<<" seam "<<center.x<<","<<center.y<<" hidden="<<distanceOf(center,a)<<" elbow="<<e.x<<","<<e.y<<std::endl;
                    assert(distanceOf(center,a)<=19 && covered>0);
                    assert(covered+width>=solid);
                    hidden=std::max(hidden,distanceOf(center,a));
                    continue;
                }
                minWidth=std::min(minWidth,width);minCore=std::min(minCore,core);
                assert(width>=(nearShoulder?10:19));
                assert(core>=(nearShoulder?3:10));
            }
        };
        measure(a,e,true);
        measure(e,r.wrist.origin,false);
        measure(r.wrist.origin,r.palm,false);
        if(grip) ++gripSamples;else ++probes;
    };
    for(int vk:{VK_DELETE,VK_BACK,VK_RETURN}){
        const auto& group=model.standard?cfg["standard"]:cfg["keyboard"];
        int key=-1;
        for(unsigned n=0;n<group["keyboard"].size();++n)
            if(group["keyboard"][n][0].asInt()==vk)key=int(n);
        if(key<0){assert(!model.standard && vk==VK_DELETE);continue;}
        uint64_t offset=uint64_t(probes)*32000;
        for(int start:{0,1000,3000,4000}){
            for(int elapsed=0;elapsed<448;elapsed+=8){
                Keys k{};
                k[vk]=elapsed<152 || (elapsed>=176 && elapsed<232);
                if(elapsed>=240 && elapsed<288)k[model.standard?'A':'P']=true;
                model.advance(k,58,offset+start+elapsed);
                assert(bool(model.state.lights&(uint64_t(1)<<key))==k[vk]);
                if(model.standard)sample(1,model.state.leftPose);
                else sample(-1,model.state.rightPose);
                if(elapsed==112){
                    model.paint(full.data());
                    const auto& hand=model.standard?model.state.leftPose:model.state.rightPose;
                    assert(hand.contact()==1);
                }
            }
        }
    }
    if(model.standard){
        for(auto grip:model.offsets) for(int breath:{-16,0,16}){
            model.state.dy8=breath;
            sample(-1,{grip,1,0},true);
        }
        assert(gripSamples==351);
    }
    std::cout<<wardrobe[look.index].key<<" Grip samples "<<gripSamples<<" longest concealed shoulder span "<<hidden<<std::endl;
    std::cout<<"delete/back/enter mode="<<(model.standard?1:2)<<" probes="<<probes
             <<" minimum width="<<minWidth<<" core="<<minCore<<std::endl;
}
