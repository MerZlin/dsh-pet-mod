// One continuous, camera-facing sleeve. A short set of cubic outlines
// follows the same three section centres as the Blender garment loft.
// Coordinates are at 100% desktop scale. The rigid lace follows the wrist.
#pragma once
inline ArmPose solveArm(int side,Point p,bool grip,double breath){
    Point a{300.+61*side,219};
    double rx=side*(p.x-a.x),ry=p.y-a.y;
    const double open=std::clamp((std::hypot(rx,ry)-52)/56,0.,1.);
    double yaw=grip ? .61*std::atan2(p.x-224,p.y-215)-.025 :
        side*std::clamp(.87*std::atan2(rx-23+open*11,ry-21),-1.035,.88);
    a.y+=breath;
    const double reach=distanceOf(p,a),heading=std::atan2(p.x-a.x,p.y-a.y);
    const double flex=.96-std::asin(19*std::sin(.96)/std::max(19.,reach));
    yaw=std::clamp(yaw,heading-flex,heading+flex);
    Point c{p.x-19*std::sin(yaw),p.y-19*std::cos(yaw)};
    const double span=distanceOf(c,a),chord=std::atan2(c.x-a.x,c.y-a.y);
    const double axis=std::clamp(chord-side*std::atan2(13.+std::clamp(-rx*.16,0.,12.),span),yaw-.38,yaw+.38);
    // The law of cosines fixes upper : fore at 2 : 3 for this bend.
    const double q=std::cos(axis-chord);
    const double radius=span/(q+std::sqrt(std::max(0.,q*q-5./9)));
    Point e{c.x-std::sin(axis)*radius,c.y-std::cos(axis)*radius};
    auto link=[](Point u,Point v,double nominal){
        return Joint{u,std::atan2(v.x-u.x,v.y-u.y),distanceOf(u,v)/nominal};
    };
    return {link(a,e,30),link(e,c,24),{c,yaw,1},p};
}

namespace fabric {
struct DrapePin { int from; double x,y; int to; double u,v,mix; };
struct DrapePath { int start,count; };
#include <tailoring.inc>

struct Basis {
    Point p;
    double xx,yx,xy,yy;
    Basis(Point p,double yaw,int side):p(p),xx(side*std::cos(yaw)),yx(-std::sin(yaw)),
        xy(side*std::sin(yaw)),yy(std::cos(yaw)){}
    Point at(double x,double y) const { return {p.x+xx*x+xy*y,p.y+yx*x+yy*y}; }
};
constexpr int AA=4, subdivisions=10;
struct Surface {
    std::vector<uint32_t> plane;
    int width=0,height=0,x0=0,y0=0;
    std::vector<std::vector<double>> spans;
    void setup(const Point* p,int n){
        double l=W,t=H,r=0,b=0;
        for(int i=0;i<n;++i){
            l=std::min(l,p[i].x);r=std::max(r,p[i].x);
            t=std::min(t,p[i].y);b=std::max(b,p[i].y);
        }
        x0=std::clamp(int(std::floor(l))-2,0,W-1);
        y0=std::clamp(int(std::floor(t))-2,0,H-1);
        width=AA*(std::clamp(int(std::ceil(r))+2,x0+1,W)-x0);
        height=AA*(std::clamp(int(std::ceil(b))+2,y0+1,H)-y0);
        plane.assign(width*height,0);
        if(int(spans.size())<height) spans.resize(height);
    }
    // Even-odd fill with clipping to the first path. Subpixel spans also
    // cover a one-pixel glint reliably when moving between two poses.
    void fill(const Point* path,int n,uint32_t col,bool outline){
        int lo=height,hi=0;
        for(int i=0;i<n;++i){
            Point a=path[i],b=path[(i+1)%n];
            if(a.y>b.y) std::swap(a,b);
            int k0=std::max(0,int(std::ceil(a.y-.5)));
            int k1=std::min(height,int(std::ceil(b.y-.5)));
            if(k1<=k0) continue;
            lo=std::min(lo,k0);hi=std::max(hi,k1);
            double slope=(b.x-a.x)/(b.y-a.y),x=a.x+(k0+.5-a.y)*slope;
            for(int k=k0;k<k1;++k,x+=slope) spans[k].push_back(x);
        }
        for(int k=lo;k<hi;++k){
            auto& row=spans[k];
            std::sort(row.begin(),row.end());
            auto pt=plane.data()+k*width;
            for(size_t j=1;j<row.size();j+=2){
                int l=std::max(0,int(std::ceil(row[j-1]-.5)));
                int r=std::min(width,int(std::ceil(row[j]-.5)));
                if(l>=r) continue;
                if(outline) std::fill(pt+l,pt+r,col);
                else for(int x=l;x<r;++x) if(pt[x])pt[x]=col;
            }
            row.clear();
        }
    }
    void stroke(const Point* path,int n,uint32_t ink){
        constexpr double radius=.76*AA;
        for(int i=1;i<n;++i){
            auto a=path[i-1],b=path[i];
            double dx=b.x-a.x,dy=b.y-a.y;
            double inv=1/std::max(1.e-9,dx*dx+dy*dy);
            int l=std::max(0,int(std::min(a.x,b.x)-radius));
            int r=std::min(width,int(std::max(a.x,b.x)+radius+1));
            int t=std::max(0,int(std::min(a.y,b.y)-radius));
            int s=std::min(height,int(std::max(a.y,b.y)+radius+1));
            for(int y=t;y<s;++y){
                double py=y+.5-a.y;
                for(int x=l;x<r;++x){
                    double px=x+.5-a.x;
                    double u=std::clamp((px*dx+py*dy)*inv,0.,1.);
                    double ox=px-u*dx,oy=py-u*dy;
                    if(ox*ox+oy*oy<=radius*radius) plane[y*width+x]=ink;
                }
            }
        }
    }
    void resolve(uint32_t* dst)const{
        constexpr uint32_t mask=0x00ff00ff;
        for(int y=0;y<height;y+=AA) for(int x=0;x<width;x+=AA){
            uint32_t rb=0,ag=0;
            for(int j=0;j<AA;++j){
                auto row=plane.data()+(y+j)*width+x;
                for(int i=0;i<AA;++i){
                    rb+=row[i]&mask;
                    ag+=(row[i]>>8)&mask;
                }
            }
            uint32_t p=(((rb+0x80008)>>4)&mask)|((((ag+0x80008)>>4)&mask)<<8);
            if(p) blendPixel(p,dst[(y0+y/AA)*W+x0+x/AA]);
        }
    }
};

void draw(uint32_t* dst,const ArmPose& pose,int side,const Palette& palette){
    auto a=pose.upper.origin,m=pose.fore.origin,c=pose.wrist.origin;
    a.y+=deskY; m.y+=deskY; c.y+=deskY;
    double bend=.84*std::atan2(side*(c.x-a.x),c.y-a.y);
    Basis frames[]={{a,0,side},{m,bend,side},{c,side*pose.wrist.yaw,side}};
    std::array<Point,std::size(pins)> controls;
    for(size_t i=0;i<controls.size();++i){
        const auto& q=pins[i];
        controls[i]=between(frames[q.from].at(q.x,q.y),frames[q.to].at(q.u,q.v),q.mix);
    }
    static thread_local Surface surf;
    surf.setup(controls.data(),pleats[0].count);
    for(auto& p:controls){
        p.x=(p.x-surf.x0)*AA;p.y=(p.y-surf.y0)*AA;
    }
    constexpr size_t limit=1+std::size(pins)/3*subdivisions;
    std::array<Point,limit> path,edge;
    int edgeCount=0;
    int fill=1;
    for(auto q:pleats){
        int n=1;
        path[0]=controls[q.start];
        for(int i=q.start+1;i<q.start+q.count;i+=3){
            const Point *p=controls.data()+i-1;
            for(int j=1;j<=subdivisions;++j){
                double t=double(j)/subdivisions,s=1-t,h=s*s*s,k=3*s*s*t,l=3*s*t*t,r=t*t*t;
                path[n++]={h*p[0].x+k*p[1].x+l*p[2].x+r*p[3].x,
                           h*p[0].y+k*p[1].y+l*p[2].y+r*p[3].y};
            }
        }
        if(!q.start){edgeCount=n;std::copy_n(path.data(),n,edge.data());}
        surf.fill(path.data(),n,palette[fill++],q.start==0);
    }
    surf.stroke(edge.data(),edgeCount,palette[0]);
    surf.resolve(dst);
}
} // namespace fabric
