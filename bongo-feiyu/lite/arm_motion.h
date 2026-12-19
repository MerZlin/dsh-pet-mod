// Included inside feiyu.cpp after Sprite and mixPremul. Logical units are
// desktop pixels at 100% scale. Each joint texture is 2x with pivot (64,64).
#pragma once

struct Point {
    double x=0, y=0;
    bool operator==(Point v) const {return x==v.x && y==v.y;}
};
#include <arm_targets.inc>

inline Point between(Point a,Point b,double t){
    return {a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t};
}
inline double distanceOf(Point a,Point b){
    return std::hypot(b.x-a.x,b.y-a.y);
}
inline double ease(double t){return t*t*(3-2*t);}

struct HandPose {
    Point palm;
    double pressure=0,lift=0;
    bool operator==(const HandPose& v) const {
        return palm==v.palm && pressure==v.pressure && lift==v.lift;
    }
    double contact() const {
        return std::clamp(pressure-.12*lift,0.,1.);
    }
    Point position(double /*breath*/) const {
        // A resting hand shares the stationary desk plane. Only the upper sleeve breathes.
        return {palm.x,palm.y-lift};
    }
};

// The physical binding controls the key light. A short physical tap may end
// before the virtual arm lands. It still gets a contact frame. A new target
// always takes priority and starts from the last *visible* position.
struct HandMotion {
    enum Stage {Rest,Strike,Hold,Return};
    Stage stage=Rest;
    HandPose visible,source,goal;
    int lastKey=-1;
    uint64_t started=0;
    double duration=1,arc=0;
    void begin(Stage next,HandPose dest,uint64_t now){
        stage=next;
        source=visible;
        goal=dest;
        started=now;
        double span=distanceOf(source.palm,goal.palm);
        duration=next==Strike ? 40+std::min(30.,.32*span) : 88+std::min(30.,.37*span);
        arc=next==Strike ? 3.4+std::min(3.9,.05*span) : 2.8+std::min(3.5,.045*span);
        arc=std::max(0.,arc-.7*source.lift);
    }
    HandPose sample(int key,const Point* targets,uint64_t now){
        HandPose rest{targets[0]};
        if(stage==Rest) visible=rest;
        if(key>=0 && key!=lastKey) begin(Strike,{targets[1+key],1},now);
        lastKey=key;
        if(stage==Hold && key<0 && now-started>=16) begin(Return,rest,now);
        if(stage!=Return && stage!=Strike) return visible;
        double t=std::min(1.,(double(now-started)+7)/duration);
        if(t>=1){
            stage=stage==Strike ? Hold : Rest;
            started=now;
            return visible=goal;
        }
        double u=ease(t);
        visible.palm=between(source.palm,goal.palm,u);
        visible.lift=source.lift*(1-u)+4*arc*u*(1-u);
        visible.pressure=source.pressure+(goal.pressure-source.pressure)*u;
        return visible;
    }
};

struct Joint {
    Point origin;
    double yaw=0,scale=1;
};
struct ArmPose {
    Joint upper,fore,wrist;
    Point palm;
};
#include "drape.h"

inline uint32_t readTexel(const Sprite& src,int u,int v){
    if(unsigned(u)>=unsigned(src.w) || unsigned(v)>=unsigned(src.h)) return 0;
    return src.data[v*src.w+u];
}
inline uint32_t samplePart(const Sprite& src,double u,double v){
    // Fast interior path. The zero extension on the exterior avoids turning
    // the very last texel into a visible border when a sleeve rotates.
    if(u<=-1 || v<=-1 || u>=src.w || v>=src.h) return 0;
    int x=int(u+1)-1, y=int(v+1)-1;
    int a=int((u-x)*256+.5),b=int((v-y)*256+.5);
    if(unsigned(x)<unsigned(src.w-1) && unsigned(y)<unsigned(src.h-1)){
        auto p=src.data+y*src.w+x;
        return mixPremul(mixPremul(p[0],p[1],a),mixPremul(p[src.w],p[src.w+1],a),b);
    }
    return mixPremul(mixPremul(readTexel(src,x,y),readTexel(src,x+1,y),a),
                     mixPremul(readTexel(src,x,y+1),readTexel(src,x+1,y+1),a),b);
}
void drawPart(uint32_t* dst,const Sprite& src,Joint pose,int side=1,int opacity=256){
    pose.origin.y+=deskY;
    const double sn=std::sin(pose.yaw),cs=std::cos(pose.yaw);
    double xmin=W,xmax=0,ymin=H,ymax=0;
    for(double u:{(src.x-64)*.5,(src.x+src.w-64)*.5}){
        for(double v:{(src.y-64)*.5,(src.y+src.h-64)*.5}){
            double x=pose.origin.x+side*cs*u+sn*v*pose.scale;
            double y=pose.origin.y-side*sn*u+cs*v*pose.scale;
            xmin=std::min(xmin,x); xmax=std::max(xmax,x);
            ymin=std::min(ymin,y); ymax=std::max(ymax,y);
        }
    }
    const int x0=std::max(0,int(std::floor(xmin))-1),x1=std::min(W,int(std::ceil(xmax))+1);
    const int y0=std::max(0,int(std::floor(ymin))-1),y1=std::min(H,int(std::ceil(ymax))+1);
    const double du=side*cs*2,dv=sn*2/pose.scale;
    const double ru=-side*sn*2,rv=cs*2/pose.scale;
    const double su=(du+ru)*.25,sv=(dv+rv)*.25,tu=(du-ru)*.25,tv=(dv-rv)*.25;
    for(int y=y0;y<y1;++y){
        double u=63.5-src.x+du*(x0+.5-pose.origin.x)+ru*(y+.5-pose.origin.y);
        double v=63.5-src.y+dv*(x0+.5-pose.origin.x)+rv*(y+.5-pose.origin.y);
        for(int x=x0;x<x1;++x,u+=du,v+=dv){
            uint32_t a=mixPremul(samplePart(src,u-su,v-sv),samplePart(src,u+su,v+sv),128);
            uint32_t b=mixPremul(samplePart(src,u-tu,v-tv),samplePart(src,u+tu,v+tv),128);
            uint32_t col=mixPremul(a,b,128);
            if(opacity<256) col=mixPremul(0,col,opacity);
            blendPixel(col,dst[y*W+x]);
        }
    }
}

struct ArmArt {
    Sprite wrist,shadow,bounce;
    fabric::Palette palette;
    std::vector<Sprite> cover,mouse,fingers,gloves;
    ArmArt(const std::string& outfit,const std::string& theme):
        wrist(outfit+"rig/wrist"),shadow("rig/shadow"),bounce("rig/bounce"),palette(fabric::styles.at(outfit)){
        cover.emplace_back(outfit+"rig/cover");
        if(outfit.empty()){
            gloves.emplace_back("rig/touch1");
            gloves.emplace_back("rig/touch2");
            for(int i=0;i<8;++i) gloves.emplace_back("rig/grip"+std::to_string(i));
        }
        for(auto name:{"mouse","mouse_left","mouse_right","mouse_side"})
            mouse.emplace_back(theme+"rig/"+name);
        for(auto name:{"finger_left","finger_right","finger_side"})
            fingers.emplace_back(std::string("rig/")+name);
    }
    void cast(uint32_t* dst,const ArmPose& p,double press) const {
        if(gloves.empty())return;
        const double w=p.wrist.yaw;
        Point at{p.palm.x-8*std::sin(w)+1,p.palm.y-8*std::cos(w)+9};
        drawPart(dst,bounce,{at,w,1.55},1,int(std::lround((.64+.2*press)*256)));
    }
    void drawContact(uint32_t* dst,const ArmPose& p,double press) const {
        if(gloves.empty()){
            Point at{p.palm.x+.5,p.palm.y+14.5+5*(1-press)};
            drawPart(dst,shadow,{at},1,int(std::lround((.35+.65*press)*174)));
        }else{
            cast(dst,p,press);
            const double w=p.wrist.yaw;
            Point at{p.palm.x+11*std::sin(w)+.7,p.palm.y+11*std::cos(w)+4.5+1.3*(1-press)};
            drawPart(dst,shadow,{at,w},1,int(std::lround((.65+.30*press)*256)));
        }
    }
    // The sleeve is behind the hair at the shoulder. On an inward reach
    // its lower section rolls in front of the bottom edge of the apron.
    // Test against the projected forearm, not a fixed rectangle.
    void drapeOver(uint32_t* dst,const ArmPose& right,const ArmPose& left,int dy8) const {
        const auto& top=cover.front();
        int base=dy8/8,frac=dy8%8;
        if(frac<0){frac+=8;--base;}
        for(auto arm:{&right,&left}){
            Point c=arm->wrist.origin,from=between(arm->fore.origin,c,gloves.empty()?.29:.20);
            // Limit how far the enlarged foreground can conceal a reaching sleeve.
            const auto shoulder=arm->upper.origin;
            from=between(shoulder,from,30./std::max(30.,distanceOf(shoulder,from)));
            c.y+=deskY; from.y+=deskY;
            const double dx=c.x-from.x,dy=c.y-from.y;
            const double inv=1/std::max(1.e-6,dx*dx+dy*dy);
            int l=arm==&right?top.x:300,r=arm==&right?300:top.x+top.w;
            for(int y=top.y+base;y<=top.y+top.h+base;++y){
                int row=y-top.y-base;
                for(int x=l;x<r;++x){
                    uint32_t pixel=mixRows(readTexel(top,x-top.x,row),readTexel(top,x-top.x,row-1),frac);
                    if(!(pixel>>24)) continue;
                    if(y>=216+deskY){
                        double u=x+.5-from.x,v=y+.5-from.y;
                        double t=std::clamp((u*dx+v*dy)*inv,0.,1.);
                        u-=dx*t;v-=dy*t;
                        double d=u*u+v*v;
                        if(d<225){
                            if(d<196)continue;
                            pixel=mixPremul(0,pixel,int(std::lround(256*(d-196)/29)));
                        }
                    }
                    blendPixel(pixel,dst[y*W+x]);
                }
            }
        }
    }
    const Sprite& hand(bool grip,unsigned buttons,double contact) const {
        if(gloves.empty()) return wrist;
        if(grip) return gloves[2+(buttons&7u)];
        if(contact>=.86) return gloves[1];
        if(contact>=.57) return gloves[0];
        return wrist;
    }
    void touch(uint32_t* dst,const ArmPose& p,int side,double contact) const {
        if(!gloves.empty()) return;
        // The index leads by two pixels. Ease the middle fingertip with it
        // only over the last fraction of the downstroke.
        int opacity=int(std::lround(256*ease(std::clamp((contact-.46)/.54,0.,1.))));
        if(opacity==0) return;
        Joint tip{p.palm,p.wrist.yaw};
        drawPart(dst,fingers[0],tip,side,opacity);
        drawPart(dst,fingers[1],tip,side,opacity/2);
    }
    void drawMouse(uint32_t* dst,const ArmPose& p,unsigned buttons) const {
        cast(dst,p,1);
        Joint grip{p.palm,p.wrist.yaw};
        drawPart(dst,mouse[0],grip);
        for(int i=0;i<3;++i) if(buttons&(1u<<i)) drawPart(dst,mouse[i+1],grip);
    }
    void drawBoth(uint32_t* dst,const ArmPose& right,const ArmPose& left,int dy8,unsigned buttons,
                  bool standard,double rightPressure,double leftPressure) const {
        fabric::draw(dst,right,-1,palette);
        fabric::draw(dst,left,1,palette);
        drapeOver(dst,right,left,dy8);
        drawPart(dst,hand(standard,buttons,rightPressure),right.wrist,-1);
        if(gloves.empty()) for(int i=0;i<3;++i)
            if(buttons&(1u<<i)) drawPart(dst,fingers[i],{right.palm,right.wrist.yaw},-1);
        drawPart(dst,hand(false,0,leftPressure),left.wrist,1);
    }
};
