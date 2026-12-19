// Windows Feiyu edition: Mver mode 1/2 bindings, premultiplied sprite compositor.
#define NOMINMAX
#include <windows.h>
#include <windowsx.h>
#include <commctrl.h>
#include <shellapi.h>
#include <json/json.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cwchar>
#include <fstream>
#include <map>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
constexpr int W=612, deskY=24, H=354+deskY;
constexpr UINT trayMessage=WM_APP+1;
const std::map<std::string,int> ids{
#include <sprites.inc>
};
inline void blendPixel(uint32_t s,uint32_t& d){
    uint32_t a=s>>24;
    if(!a) return;
    if(a==255) { d=s; return; }
    constexpr unsigned mask=0xff00ff;
    auto scale=[a](uint32_t v) {return ((((v&mask)*(256-a))>>8)&mask);};
    d=s+scale(d)+(scale(d>>8)<<8);
}
void drawBitmap(uint32_t* dest,int x,int y,int w,int h,const uint32_t* data){
    for(int j=std::max(0,-y); j<std::min(h,H-y); ++j){
        for(int i=std::max(0,-x); i<std::min(w,W-x); ++i)
            blendPixel(data[j*w+i],dest[(y+j)*W+x+i]);
    }
}
// Vertical subpixel sampling of premultiplied rows, weighted in eighths.
inline uint32_t mixRows(uint32_t lower,uint32_t upper,int weight){
    if(!weight) return lower;
    if(weight==8) return upper;
    int a=8-weight;
    unsigned lo=((lower&0xff00ffu)*a+(upper&0xff00ffu)*weight+0x40004u)>>3&0xff00ffu;
    unsigned hi=(((lower>>8)&0xff00ffu)*a+((upper>>8)&0xff00ffu)*weight+0x40004u)>>3&0xff00ffu;
    return lo|(hi<<8);
}
struct Sprite {
    int x,y,w,h;
    const uint32_t* data;
    explicit Sprite(const std::string& path) {
        HRSRC res=FindResourceW(nullptr,MAKEINTRESOURCEW(ids.at(path)),RT_RCDATA);
        if (!res) throw std::runtime_error(path);
        auto p=static_cast<const int*>(LockResource(LoadResource(nullptr,res)));
        x=p[0]; y=p[1]; w=p[2]; h=p[3];
        if(x<0 || y<0 || w<=0 || h<=0 || x+w>W || y+h>H ||
           SizeofResource(nullptr,res)!=unsigned(16+w*h*4)) throw std::runtime_error(path);
        data=reinterpret_cast<const uint32_t*>(p+4);
    }
    void draw(uint32_t* dest,int dx=0,int dy=0) const {
        drawBitmap(dest,x+dx,y+dy,w,h,data);
    }
    // Draw shifted vertically by q8 eighths of a pixel without allocating.
    void drawShifted(uint32_t* dest,int q8) const {
        if(q8%8==0){draw(dest,0,q8/8);return;}
        int base=q8/8, frac=q8%8;
        if(frac<0){frac+=8;--base;}
        int oy0=std::max(0,y+base), oy1=std::min(H,y+h+base+1);
        int ox0=std::max(0,x), ox1=std::min(W,x+w);
        for(int oy=oy0;oy<oy1;++oy){
            int r=oy-base-y;
            for(int ox=ox0;ox<ox1;++ox){
                int i=ox-x;
                uint32_t lower=(r>=0 && r<h)?data[r*w+i]:0;
                uint32_t upper=(r-1>=0 && r-1<h)?data[(r-1)*w+i]:0;
                uint32_t s=mixRows(lower,upper,frac);
                blendPixel(s,dest[oy*W+ox]);
            }
        }
    }
};
struct ShiftedSprite {
    int x=0,y=0,w=0,h=0;
    std::vector<uint32_t> pixels;
    ShiftedSprite()=default;
    // Precompute one vertical position over the source bounds plus 2 px headroom.
    ShiftedSprite(const Sprite& src,int q8){
        constexpr int pad=2;
        x=src.x; y=src.y-pad; w=src.w; h=src.h+2*pad;
        pixels.resize(size_t(w)*h);
        int base=q8/8, frac=q8%8;
        if(frac<0){frac+=8;--base;}
        for(int j=0;j<h;++j){
            int r=j-pad-base;
            for(int i=0;i<w;++i){
                uint32_t lower=(r>=0 && r<src.h)?src.data[r*w+i]:0;
                uint32_t upper=(r-1>=0 && r-1<src.h)?src.data[(r-1)*w+i]:0;
                pixels[size_t(j)*w+i]=mixRows(lower,upper,frac);
            }
        }
    }
    void draw(uint32_t* dest) const {
        drawBitmap(dest,x,y,w,h,pixels.data());
    }
};

using Keys=std::array<bool,256>;
inline bool isMouseButton(int vk){
    return vk==VK_LBUTTON || vk==VK_RBUTTON || vk==VK_MBUTTON ||
           vk==VK_XBUTTON1 || vk==VK_XBUTTON2;
}
inline bool isCountedKey(int vk){
    if(vk<1 || vk>254 || isMouseButton(vk)) return false;
    // Generic modifier keys duplicate the left/right variants.
    return vk!=VK_SHIFT && vk!=VK_CONTROL && vk!=VK_MENU;
}
bool countInputEdges(const Keys& down,Keys& previous,uint64_t& keys,uint64_t& clicks){
    bool changed=false;
    for(int vk=1;vk<=254;++vk){
        if(!down[vk] || previous[vk]) continue;
        if(isMouseButton(vk)){++clicks;changed=true;}
        else if(isCountedKey(vk)){++keys;changed=true;}
    }
    previous=down;
    return changed;
}

inline uint32_t mixPremul(uint32_t a,uint32_t b,int w){
    if(w<=0) return a;
    if(w>=256) return b;
    unsigned inv=unsigned(256-w);
    unsigned lo=(((a&0xff00ffu)*inv+(b&0xff00ffu)*unsigned(w)+0x800080u)>>8)&0xff00ffu;
    unsigned hi=((((a>>8)&0xff00ffu)*inv+((b>>8)&0xff00ffu)*unsigned(w)+0x800080u)>>8)&0xff00ffu;
    return lo|(hi<<8);
}
struct ScaleMap {
    int sw=0,sh=0,dw=0,dh=0;
    std::vector<int> x0,x1,xw,y0,y1,yw;
    std::vector<uint32_t> temp;
    void prepare(int source_w,int source_h,int dest_w,int dest_h){
        sw=source_w; sh=source_h; dw=dest_w; dh=dest_h;
        if(dw==sw && dh==sh) return;
        x0.resize(dw); x1.resize(dw); xw.resize(dw);
        y0.resize(dh); y1.resize(dh); yw.resize(dh);
        for(int x=0;x<dw;++x){
            double p=((x+0.5)*sw)/dw-0.5;
            int i=int(std::floor(p));
            double f=p-i;
            if(i<0){i=0;f=0;}
            if(i>=sw-1){i=sw-1;f=0;}
            int w=int(std::lround(f*256.0));
            x0[x]=i; x1[x]=std::min(i+1,sw-1); xw[x]=std::clamp(w,0,256);
        }
        for(int y=0;y<dh;++y){
            double p=((y+0.5)*sh)/dh-0.5;
            int i=int(std::floor(p));
            double f=p-i;
            if(i<0){i=0;f=0;}
            if(i>=sh-1){i=sh-1;f=0;}
            int w=int(std::lround(f*256.0));
            y0[y]=i; y1[y]=std::min(i+1,sh-1); yw[y]=std::clamp(w,0,256);
        }
        temp.resize(size_t(dw)*sh);
    }
    void apply(const uint32_t* source,uint32_t* dest){
        if(dw==sw && dh==sh){std::copy_n(source,size_t(sw)*sh,dest);return;}
        for(int y=0;y<sh;++y){
            const uint32_t* row=source+size_t(y)*sw;
            uint32_t* out=temp.data()+size_t(y)*dw;
            for(int x=0;x<dw;++x)
                out[x]=mixPremul(row[x0[x]],row[x1[x]],xw[x]);
        }
        for(int y=0;y<dh;++y){
            const uint32_t* r0=temp.data()+size_t(y0[y])*dw;
            const uint32_t* r1=temp.data()+size_t(y1[y])*dw;
            uint32_t* out=dest+size_t(y)*dw;
            int w=yw[y];
            for(int x=0;x<dw;++x)
                out[x]=mixPremul(r0[x],r1[x],w);
        }
    }
};
inline uint32_t premulColor(int r,int g,int b,int a){
    a=std::clamp(a,0,255);
    return (uint32_t(b*a/255)) | (uint32_t(g*a/255)<<8) |
           (uint32_t(r*a/255)<<16) | (uint32_t(a)<<24);
}
struct TextMask {
    std::wstring text;
    int fontPx=0,scalePercent=0,w=0,h=0,padX=0,padY=0;
    std::vector<uint8_t> alpha;
};
void renderTextMask(TextMask& mask,const std::wstring& text,int fontPx,int scalePercent){
    if(mask.text==text && mask.fontPx==fontPx && mask.scalePercent==scalePercent && !mask.alpha.empty())
        return;
    mask=TextMask{};
    mask.text=text; mask.fontPx=fontPx; mask.scalePercent=scalePercent;
    mask.padX=std::max(6,int(std::lround(8.0*scalePercent/100.0)));
    mask.padY=std::max(2,int(std::lround(3.0*scalePercent/100.0)));
    HDC dc=CreateCompatibleDC(nullptr);
    HFONT font=CreateFontW(-fontPx,0,0,0,FW_SEMIBOLD,FALSE,FALSE,FALSE,
        DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,ANTIALIASED_QUALITY,
        DEFAULT_PITCH|FF_SWISS,L"Microsoft YaHei UI");
    HGDIOBJ oldFont=SelectObject(dc,font);
    RECT calc{0,0,0,0};
    DrawTextW(dc,text.c_str(),int(text.size()),&calc,DT_LEFT|DT_TOP|DT_NOPREFIX|DT_CALCRECT);
    int textW=std::max(1,int(calc.right-calc.left));
    int textH=std::max(fontPx,int(calc.bottom-calc.top));
    mask.w=textW+2*mask.padX;
    mask.h=textH+2*mask.padY;
    BITMAPINFO bi{};
    bi.bmiHeader={sizeof(BITMAPINFOHEADER),mask.w,-mask.h,1,32,BI_RGB,0,0,0,0,0};
    void* bits=nullptr;
    HBITMAP bitmap=CreateDIBSection(dc,&bi,DIB_RGB_COLORS,&bits,nullptr,0);
    HGDIOBJ oldBitmap=SelectObject(dc,bitmap);
    std::fill_n(static_cast<uint32_t*>(bits),size_t(mask.w)*mask.h,0u);
    SetBkMode(dc,TRANSPARENT);
    SetTextColor(dc,RGB(255,255,255));
    RECT rect{mask.padX,mask.padY,mask.padX+textW,mask.padY+textH};
    DrawTextW(dc,text.c_str(),int(text.size()),&rect,DT_LEFT|DT_TOP|DT_NOPREFIX);
    mask.alpha.resize(size_t(mask.w)*mask.h);
    const uint32_t* pixels=static_cast<const uint32_t*>(bits);
    for(size_t i=0;i<mask.alpha.size();++i){
        uint32_t v=pixels[i];
        int r=int((v>>16)&255),g=int((v>>8)&255),b=int(v&255);
        mask.alpha[i]=uint8_t(std::max(r,std::max(g,b)));
    }
    SelectObject(dc,oldBitmap);
    DeleteObject(bitmap);
    SelectObject(dc,oldFont);
    DeleteObject(font);
    DeleteDC(dc);
}
void drawStatsOverlay(uint32_t* pixels,int width,int height,int scalePercent,
                      const std::wstring& text,TextMask& mask,const Sprite* pet=nullptr){
    int fontPx=std::max(11,int(std::lround(14.0*scalePercent/100.0)));
    renderTextMask(mask,text,fontPx,scalePercent);
    float s=scalePercent/100.0f;
    constexpr int topNative=6, gapNative=3;
    int py=std::lround(topNative*s);
    int px=width-mask.w-std::lround(10.0*s);
    if(pet){
        // Place the list just to the right of the pet silhouette beside the
        // rows it occupies, rather than against the window frame.
        int bottomNative=topNative+int(std::ceil(mask.h/s));
        int right=0;
        int y0=std::max(pet->y,topNative);
        int y1=std::min(pet->y+pet->h,bottomNative+1);
        for(int y=y0;y<y1;++y){
            for(int i=pet->w-1;i>=0;--i){
                if((pet->data[(y-pet->y)*pet->w+i]>>24)>64){
                    right=std::max(right,pet->x+i+1);
                    break;
                }
            }
        }
        if(right>0) px=std::lround((right+gapNative)*s);
    }
    if(px<0) px=0;
    if(px+mask.w>width) px=std::max(0,width-mask.w);
    if(px>=width || py>=height) return;
    float radius=std::min(mask.h*0.5f,8.0f*s);
    float hx=mask.w*0.5f, hy=mask.h*0.5f;
    uint32_t background=premulColor(23,31,64,185);
    uint32_t border=premulColor(104,150,235,175);
    float borderWidth=std::max(1.0f,s);
    for(int y=0;y<mask.h;++y){
        int oy=py+y;
        if(oy>=height) break;
        for(int x=0;x<mask.w;++x){
            int ox=px+x;
            if(ox>=width) break;
            float qx=std::fabs(x+0.5f-hx)-(hx-radius);
            float qy=std::fabs(y+0.5f-hy)-(hy-radius);
            float ax=std::max(qx,0.0f), ay=std::max(qy,0.0f);
            float d=std::sqrt(ax*ax+ay*ay)+std::min(std::max(qx,qy),0.0f)-radius;
            if(d>0.5f) continue;
            float cov=std::clamp(0.5f-d,0.0f,1.0f);
            uint32_t base = d > -borderWidth ? border : background;
            int alpha=int(((base>>24)&255)*cov);
            uint32_t pill=premulColor(int((base>>16)&255),int((base>>8)&255),int(base&255),alpha);
            uint32_t& dest=pixels[size_t(oy)*width+ox];
            blendPixel(pill,dest);
            uint8_t t=mask.alpha[size_t(y)*mask.w+x];
            if(t){
                int textAlpha=int(t)*242/255;
                blendPixel(premulColor(245,248,255,textAlpha),dest);
            }
        }
    }
}
using Combo=std::vector<int>;
Combo bindKeys(const Json::Value& list){
    if(!list.isArray() || list.empty()) throw std::runtime_error("Invalid binding");
    Combo combo;
    for(auto& value:list){
        int k=value.asInt();
        if(k<1 || k>254) throw std::runtime_error("Invalid virtual key");
        combo.push_back(k);
    }
    return combo;
}
bool pressed(const Keys& keys,const Combo& combo){
    return std::all_of(combo.begin(),combo.end(),[&](int k){return keys[k];});
}
struct Layer {
    Sprite sprite;
    Combo combo;
    uint64_t since=0;
};
using Layers=std::vector<Layer>;
struct Binding {
    Combo combo;
    uint64_t since=0;
};
using Bindings=std::vector<Binding>;
template<typename Sequence>
int update(Sequence& layers,const Keys& keys,uint64_t tick){
    int last=-1;
    for(size_t i=0;i<layers.size();++i){
        auto& layer=layers[i];
        if(!pressed(keys,layer.combo)){layer.since=0;continue;}
        if(!layer.since) layer.since=tick;
        if(last<0 || layer.since>layers[last].since) last=int(i);
    }
    return last;
}
// Milliseconds from the existing UI timer. Skip intermediate cels after a
// stall, and redraw only when the visible pose actually changes.
int faceFrame(int face,uint64_t elapsed){
    if(face<0){
        const int phase=int(elapsed%8400);
        for(int onset:{1680,4920,5250}){
            int age=phase-onset;
            if(age>=0 && age<175) return age<45 || age>=115 ? 1:2;
        }
        return 0;
    }
    constexpr int speed[]={135,105,160,360};
    constexpr int cycle[][8]={
        {0,1,2,3,2,1,0,0},
        {0,1,2,3,2,1,0,0},
        {0,1,2,3,2,3,2,1},
        {0,1,2,3,3,0,0,0}
    };
    return cycle[face][(elapsed/speed[face])%8];
}

#include "arm_motion.h"

struct State {
    HandPose leftPose,rightPose;
    int dy8=0,frame=0;
    Point grip;
    int face=-1,left=-1,right=-1;
    uint64_t lights=0;
    unsigned buttons=0;
    bool operator==(const State& o) const {
        return dy8==o.dy8 && frame==o.frame && grip==o.grip && face==o.face && left==o.left && right==o.right &&
               leftPose==o.leftPose && rightPose==o.rightPose && lights==o.lights && buttons==o.buttons;
    }
};
struct Outfit {
    const char* key;
    const wchar_t* label;
    const char* theme;
};
constexpr Outfit wardrobe[]={
    {"feiyu",L"肥鱼 · 女仆",""},
    {"feiyu_winter",L"肥鱼 · 鲸鱼毛衣",""},
    {"gpt",L"GPT · 白龙","gpt/"},
    {"gpt_winter",L"GPT · 贝雷帽冬装","gpt/"},
    {"grok",L"Grok · 黑金礼服","grok/"},
    {"starcat",L"星猫 · 星辉异瞳","starcat/"},
    {"marigold",L"橙花 · 礼裙","marigold/"},
    {"feiyu_hat",L"肥鱼 · 鲸鱼礼帽",""},
    {"nightcat",L"黑猫 · 睡眠眼罩","nightcat/"}
};
struct Look {
    int index=0;
    bool purple=false;
    explicit Look(const Json::Value& ui){
        if(!ui.isObject()) return;
        if(ui["outfit"].isString()){
            for(size_t i=0;i<std::size(wardrobe);++i)
                if(ui["outfit"].asString()==wardrobe[i].key) index=int(i);
        }
        purple=ui["gptPurpleEyes"].isBool() && ui["gptPurpleEyes"].asBool();
    }
    Look()=default;
    std::string prefix() const {return index?std::string(wardrobe[index].key)+"/":"";}
    std::string theme() const {return wardrobe[index].theme;}
    bool dragon() const {return theme()=="gpt/";}
};
struct Model {
    bool standard=false,keep=true,desktop=true,top=true;
    int interval=16;
    Layers lights,faces;
    Bindings left,right;
    Sprite body,deck;
    ArmArt art;
    std::array<Point,117> offsets{};
    std::array<ShiftedSprite,33> bodyShifts;
    std::vector<Sprite> blinks,animated;
    uint64_t faceStart=0;
    HandMotion leftMotion,rightMotion;
    int pendingFace=-2,menuFace=-1;
    std::array<Combo,3> buttons;
    Combo clear;
    std::vector<int> watched;
    State state;
    uint64_t tick=0;

    explicit Model(const Json::Value& cfg,Look look={}):
        body(look.prefix()+(look.dragon() && look.purple?"motion/purple":"motion/body")),
        deck(look.theme()+(cfg["mode"].asInt()==1?"motion/standard":"motion/keyboard")),
        art(look.prefix(),look.theme()){
        const std::string outfit=look.prefix(), theme=look.theme();
        const std::string expr=outfit+"expression/";
        const int mode=cfg["mode"].asInt();
        if(mode!=1 && mode!=2) throw std::runtime_error("Expected Mver mode 1 or 2");
        standard=mode==1;
        std::string dir=standard?"standard":"keyboard";
        const auto& section=cfg[dir];
        dir+="/";
        const auto& decor=cfg["decoration"];
        desktop=decor["desktop_pet"].asBool();
        top=decor["topWindow"].asBool();
        keep=decor["emoticonKeep"].asBool();
        interval=1000/std::clamp(decor["framerateLimit"].asInt(),10,60);
        auto binding=[&](const Json::Value& v){
            auto keys=bindKeys(v);
            watched.insert(watched.end(),keys.begin(),keys.end());
            return keys;
        };
        clear=binding(decor["emoticonClear"]);
        auto load=[&](Layers& layers,std::string name,int count){
            const auto& list=section[name];
            if(!list.isArray() || int(list.size())!=count) throw std::runtime_error("Incompatible preset: "+name);
            for(const auto& item:list){
                const std::string id=std::to_string(layers.size());
                std::string path=(name=="keyboard"?theme:outfit)+dir+name+"/"+id;
                if(name=="face" && look.index) path=expr+id+"-0";
                layers.push_back({Sprite(path),binding(item)});
            }
        };
        load(lights,"keyboard",standard?52:30);
        load(faces,"face",4);
        // All resting faces are part of the portrait. Only eyelid patches animate.
        if(look.index){
            std::string idle=expr+(look.dragon() && !look.purple?"blank":"idle");
            for(int i=1;i<3;++i) blinks.emplace_back(idle+std::to_string(i));
        }else{
            for(int i=1;i<=2;++i) blinks.emplace_back("motion/blink"+std::to_string(i));
        }
        for(int i=0;i<4;++i)
            for(int j=1;j<=3;++j)
                animated.emplace_back((look.index?expr:"motion/face")+std::to_string(i)+"-"+std::to_string(j));
        auto bindArm=[&](Bindings& arm,const char* name,size_t count){
            const auto& list=section[name];
            if(!list.isArray() || list.size()!=count) throw std::runtime_error(std::string("Incompatible arm preset: ")+name);
            for(const auto& item:list) arm.push_back({binding(item)});
        };
        if(standard){
            bindArm(left,"hand",std::size(handGoals)-1);
            int button=0;
            for(auto name:{"mouse_left","mouse_right","mouse_side"})
                buttons[button++]=binding(section[name]);
            const auto& values=section["mouse_offsets"];
            if(!values.isArray() || values.size()!=117) throw std::runtime_error("Invalid mouse offsets");
            for(int i=0;i<117;++i){
                const auto& delta=values[i];
                if(!delta.isArray() || delta.size()!=2 || !delta[0].isInt() || !delta[1].isInt())
                    throw std::runtime_error("Invalid mouse offset");
                offsets[i]={196.+std::clamp(delta[0].asInt(),-36,20),281.+std::clamp(delta[1].asInt(),-20,16)};
            }
        }else{
            bindArm(left,"lefthand",std::size(lefthandGoals)-1);
            bindArm(right,"righthand",std::size(righthandGoals)-1);
        }
        std::sort(watched.begin(),watched.end());
        watched.erase(std::unique(watched.begin(),watched.end()),watched.end());
        for(int i=0;i<33;++i) bodyShifts[i]=ShiftedSprite(body,i-16);
    }
    void chooseFace(int index){
        if(index>=-1 && index<4) pendingFace=index;
    }
    // Interpolate inside the original 13 by 9 pad. Both the physical mouse
    // and the hand use the same subpixel position with no extra frame lag.
    Point gripAt(double u,double v) const {
        double x=std::clamp(u,0.,1.)*12,y=std::clamp(v,0.,1.)*8;
        int i=std::min(11,int(x)),j=std::min(7,int(y)),n=j*13+i;
        Point p=between(between(offsets[n],offsets[n+1],x-i),
                        between(offsets[n+13],offsets[n+14],x-i),y-j);
        return {std::round(p.x*16)/16,std::round(p.y*16)/16};
    }
    bool advance(const Keys& keys,int pose,uint64_t now=0){
        return advance(keys,offsets.at(pose),now);
    }
    bool advance(const Keys& keys,Point grip,uint64_t now){

        State next;
        next.left=update(left,keys,++tick);
        next.right=update(right,keys,tick);
        next.leftPose=leftMotion.sample(next.left,standard ? handGoals : lefthandGoals,now);
        if(!standard) next.rightPose=rightMotion.sample(next.right,righthandGoals,now);
        update(lights,keys,tick);
        for(size_t i=0;i<lights.size();++i)
            if(lights[i].since) next.lights|=uint64_t(1)<<i;
        next.face=update(faces,keys,tick);
        if(keep){
            const int face=next.face;
            next.face=state.face;
            if(face>=0 && faces[face].since==tick)
                next.face=state.face==face?-1:face;
        }
        else if(next.face<0) next.face=menuFace;
        if(pendingFace!=-2){
            next.face=menuFace=pendingFace;
            pendingFace=-2;
        }
        if(pressed(keys,clear)) next.face=menuFace=-1;
        if(next.face!=state.face) faceStart=now;
        next.frame=faceFrame(next.face,now-faceStart);
        // Smooth 4 s breathing, sampled on every UI tick and quantised to 1/8 px.
        constexpr double tau=6.28318530717958647692;
        next.dy8=int(std::lround(-16.0*std::sin(tau*double(now%4000)/4000.0)));
        if(standard){
            next.grip=grip;
            for(int i=0;i<3;++i)
                if(pressed(keys,buttons[i])) next.buttons|=1u<<i;
        }
        bool changed=tick==1 || !(next==state);
        state=next;
        return changed;
    }
    void paint(uint32_t* pixels) const {
        std::fill_n(pixels,W*H,desktop?0u:0xffffffffu);
        bodyShifts[state.dy8+16].draw(pixels);
        if(state.face<0){
            if(state.frame) blinks[state.frame-1].drawShifted(pixels,state.dy8);
        }else{
            const Sprite& cel=state.frame ? animated[3*state.face+state.frame-1] : faces[state.face].sprite;
            cel.drawShifted(pixels,state.dy8);
        }
        deck.draw(pixels);
        for(size_t i=0;i<lights.size();++i)
            if(state.lights&(uint64_t(1)<<i)) lights[i].sprite.draw(pixels);
        double breath=state.dy8/8.;
        ArmPose leftArm=solveArm(1,state.leftPose.position(breath),false,breath);
        ArmPose rightArm=solveArm(-1,standard?state.grip:state.rightPose.position(breath),standard,breath);
        if(standard) art.drawMouse(pixels,rightArm,state.buttons);
        else art.drawContact(pixels,rightArm,state.rightPose.contact());
        art.drawContact(pixels,leftArm,state.leftPose.contact());
        art.drawBoth(pixels,rightArm,leftArm,state.dy8,state.buttons,standard,
                     state.rightPose.contact(),state.leftPose.contact());
        art.touch(pixels,leftArm,1,state.leftPose.contact());
        if(!standard) art.touch(pixels,rightArm,-1,state.rightPose.contact());
    }
};
Json::Value config(const char* file){
    std::ifstream f(file);
    Json::Value cfg;
    std::string errors; if(!f || !Json::parseFromStream(Json::CharReaderBuilder{},f,&cfg,&errors)) throw std::runtime_error(file);
    return cfg;
}

struct Surface {
    int w=0,h=0;
    HDC dc=nullptr;
    HBITMAP bitmap=nullptr;
    HGDIOBJ old=nullptr;
    uint32_t* pixels=nullptr;
    Surface()=default;
    Surface(const Surface&)=delete;
    Surface& operator=(const Surface&)=delete;
    void reset(int width,int height){
        if(bitmap && dc) SelectObject(dc,old);
        if(bitmap) DeleteObject(bitmap);
        if(dc) DeleteDC(dc);
        w=0;h=0;dc=nullptr;bitmap=nullptr;old=nullptr;pixels=nullptr;
        if(width<=0 || height<=0) return;
        HDC newdc=CreateCompatibleDC(nullptr);
        BITMAPINFO bi{};
        bi.bmiHeader={sizeof(BITMAPINFOHEADER),width,-height,1,32,BI_RGB,0,0,0,0,0};
        void* bits=nullptr;
        HBITMAP newbitmap=CreateDIBSection(newdc,&bi,DIB_RGB_COLORS,&bits,nullptr,0);
        if(!newdc || !newbitmap){
            if(newbitmap) DeleteObject(newbitmap);
            if(newdc) DeleteDC(newdc);
            throw std::runtime_error("CreateDIBSection");
        }
        dc=newdc; bitmap=newbitmap; pixels=static_cast<uint32_t*>(bits);
        w=width; h=height;
        old=SelectObject(dc,bitmap);
    }
    ~Surface(){reset(0,0);}
};

constexpr int MIN_SCALE=50, MAX_SCALE=200;
bool validScale(int value){
    return value>=MIN_SCALE && value<=MAX_SCALE;
}
int parseScalePercent(const std::wstring& text){
    size_t i=0,j=text.size();
    auto space=[](wchar_t c){return c==L' ' || c==L'\t' || c==L'\r' || c==L'\n';};
    while(i<j && space(text[i])) ++i;
    while(j>i && space(text[j-1])) --j;
    if(j>i && text[j-1]==L'%') --j;
    while(j>i && space(text[j-1])) --j;
    if(i>=j || j-i>4) return -1;
    int value=0;
    for(size_t k=i;k<j;++k){
        if(text[k]<L'0' || text[k]>L'9') return -1;
        value=value*10+int(text[k]-L'0');
    }
    return value;
}
constexpr int ID_MODE_STANDARD=201, ID_MODE_KEYBOARD=202, ID_SCALE_SLIDER=203;
constexpr int ID_STATS_SHOW=204, ID_STATS_RESET=205, ID_STATS_COUNT=206, ID_CLOSE=207;
constexpr int ID_SCALE_EDIT=208, ID_SCALE_UNIT=209, ID_AUTOSTART=210;
constexpr int ID_HOTKEY_BTN=211, ID_DAILY_LIST=212;
constexpr int HOTKEY_ID_HIDE=1;
#ifndef MOD_NOREPEAT
#define MOD_NOREPEAT 0x4000
#endif
const wchar_t* RUN_KEY=L"Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const wchar_t* RUN_VALUE=L"FeiyuBongoCatMver";
bool isDlcMode=false;
HBRUSH settingsBrush=nullptr;

std::string todayKey(){
    SYSTEMTIME st{};
    GetLocalTime(&st);
    char buffer[16]{};
    std::snprintf(buffer,sizeof(buffer),"%04u-%02u-%02u",
        unsigned(st.wYear),unsigned(st.wMonth),unsigned(st.wDay));
    return buffer;
}
std::wstring widenAscii(const std::string& text){
    return std::wstring(text.begin(),text.end());
}
std::wstring keyName(int vk){
    if((vk>='A' && vk<='Z') || (vk>='0' && vk<='9')) return std::wstring(1,wchar_t(vk));
    if(vk>=VK_F1 && vk<=VK_F24) return L"F"+std::to_wstring(vk-VK_F1+1);
    switch(vk){
        case VK_SPACE: return L"Space";
        case VK_TAB: return L"Tab";
        case VK_RETURN: return L"Enter";
        case VK_ESCAPE: return L"Esc";
        case VK_BACK: return L"Backspace";
        case VK_DELETE: return L"Delete";
        case VK_INSERT: return L"Insert";
        case VK_HOME: return L"Home";
        case VK_END: return L"End";
        case VK_PRIOR: return L"PageUp";
        case VK_NEXT: return L"PageDown";
        case VK_LEFT: return L"Left";
        case VK_RIGHT: return L"Right";
        case VK_UP: return L"Up";
        case VK_DOWN: return L"Down";
    }
    UINT scan=MapVirtualKeyW(UINT(vk),MAPVK_VK_TO_VSC);
    wchar_t buffer[64]{};
    if(scan && GetKeyNameTextW(LONG(scan)<<16,buffer,64)) return buffer;
    return L"VK"+std::to_wstring(vk);
}
std::wstring hotkeyText(int mods,int vk){
    if(!vk) return L"未设置";
    std::wstring out;
    auto add=[&](const wchar_t* name){
        if(!out.empty()) out+=L"+";
        out+=name;
    };
    if(mods&MOD_CONTROL) add(L"Ctrl");
    if(mods&MOD_ALT) add(L"Alt");
    if(mods&MOD_SHIFT) add(L"Shift");
    if(mods&MOD_WIN) add(L"Win");
    std::wstring key=keyName(vk);
    add(key.c_str());
    return out;
}
std::wstring quotedExePath(){
    wchar_t path[32768]{};
    DWORD length=GetModuleFileNameW(nullptr,path,32768);
    if(!length) return L"";
    return L"\""+std::wstring(path,length)+L"\"";
}
bool autostartEnabled(){
    HKEY key=nullptr;
    if(RegOpenKeyExW(HKEY_CURRENT_USER,RUN_KEY,0,KEY_QUERY_VALUE,&key)!=ERROR_SUCCESS) return false;
    wchar_t buffer[32768]{};
    DWORD size=sizeof(buffer);
    DWORD type=0;
    LONG result=RegQueryValueExW(key,RUN_VALUE,nullptr,&type,
        reinterpret_cast<LPBYTE>(buffer),&size);
    RegCloseKey(key);
    if(result!=ERROR_SUCCESS || (type!=REG_SZ && type!=REG_EXPAND_SZ)) return false;
    return _wcsicmp(buffer,quotedExePath().c_str())==0;
}
bool setAutostartEnabled(bool enabled){
    HKEY key=nullptr;
    if(RegCreateKeyExW(HKEY_CURRENT_USER,RUN_KEY,0,nullptr,0,KEY_SET_VALUE,nullptr,&key,nullptr)
       !=ERROR_SUCCESS) return false;
    LONG result;
    if(enabled){
        std::wstring command=quotedExePath();
        result=RegSetValueExW(key,RUN_VALUE,0,REG_SZ,
            reinterpret_cast<const BYTE*>(command.c_str()),
            DWORD((command.size()+1)*sizeof(wchar_t)));
    }else{
        result=RegDeleteValueW(key,RUN_VALUE);
        if(result==ERROR_FILE_NOT_FOUND) result=ERROR_SUCCESS;
    }
    RegCloseKey(key);
    return result==ERROR_SUCCESS;
}
LRESULT CALLBACK hotkeyButtonProc(HWND h,UINT msg,WPARAM wp,LPARAM lp,
                                   UINT_PTR id,DWORD_PTR ref);

struct DailyCounts {
    std::map<std::string,std::pair<uint64_t,uint64_t>> daily;
    std::string day;
    uint64_t keyCount=0,clickCount=0;
    bool selectDay(const std::string& date){
        if(day==date) return false;
        day=date;
        auto row=daily.find(day);
        keyCount=row==daily.end()?0:row->second.first;
        clickCount=row==daily.end()?0:row->second.second;
        return true;
    }
};
constexpr int ID_OUTFIT=213, ID_PURPLE=214;
Json::Value readUi(){
    std::ifstream f("ui.json");
    Json::Value cfg;
    std::string errors;
    if(!f || !Json::parseFromStream(Json::CharReaderBuilder{},f,&cfg,&errors) || !cfg.isObject())
        return Json::Value(Json::objectValue);
    return cfg;
}

struct App : DailyCounts {
    Look look;
    Model model;
    Surface surface;
    Surface scaledSurface;
    ScaleMap scaleMap;
    TextMask statsMask;
    NOTIFYICONDATAW tray{};
    HWND hwnd=nullptr;
    HWND settings=nullptr;
    HFONT uiFont=nullptr;
    bool reload=false;
    int scalePercent=100;
    bool showStats=true;
    bool uiDirty=false;
    uint64_t lastSave=0;
    bool statsArmed=false;
    bool syncingScale=false;
    bool capturingHotkey=false;
    bool hotkeyRegistered=false;
    int hideHotkeyMods=MOD_CONTROL|MOD_ALT;
    int hideHotkeyVk='H';
    Keys statsPrevious{};
    const uint64_t started=GetTickCount64();

    explicit App():App(readUi()){}
    explicit App(const Json::Value& ui):look(ui),model(config("config.json"),look){
        surface.reset(W,H);
        loadUi(ui);
        selectDay(todayKey());
        scaleMap.prepare(W,H,winW(),winH());
        if(scalePercent!=100) scaledSurface.reset(winW(),winH());
        uiFont=CreateFontW(-13,0,0,0,FW_NORMAL,FALSE,FALSE,FALSE,
            DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,
            DEFAULT_PITCH|FF_SWISS,L"Microsoft YaHei UI");
        lastSave=GetTickCount64();
    }
    ~App(){
        if(uiDirty) saveUi();
        if(uiFont) DeleteObject(uiFont);
    }
    int winW() const {return std::max(1,(W*scalePercent+50)/100);}
    int winH() const {return std::max(1,(H*scalePercent+50)/100);}

    void loadUi(const Json::Value& cfg){
        if(cfg.isMember("scale") && cfg["scale"].isInt()){
            int value=cfg["scale"].asInt();
            if(validScale(value)) scalePercent=value;
        }
        if(cfg.isMember("showStats") && cfg["showStats"].isBool())
            showStats=cfg["showStats"].asBool();
        if(cfg.isMember("daily") && cfg["daily"].isObject()){
            const auto& rows=cfg["daily"];
            for(const auto& date:rows.getMemberNames()){
                const auto& row=rows[date];
                if(row.isArray() && row.size()>=2 &&
                   row[0].isUInt64() && row[1].isUInt64())
                    daily[date]={row[0].asUInt64(),row[1].asUInt64()};
            }
        }
        if(cfg.isMember("hideHotkey") && cfg["hideHotkey"].isObject()){
            const auto& hotkey=cfg["hideHotkey"];
            if(hotkey["vk"].isInt() && hotkey["mods"].isInt()){
                int vk=hotkey["vk"].asInt();
                if(vk>=0 && vk<=254){
                    hideHotkeyVk=vk;
                    hideHotkeyMods=hotkey["mods"].asInt()&(MOD_ALT|MOD_CONTROL|MOD_SHIFT|MOD_WIN);
                }
            }
        }
    }
    bool saveUi(){
        std::ofstream f("ui.json",std::ios::binary|std::ios::trunc);
        if(f){
            f << "{\n  \"scale\": " << scalePercent
              << ",\n  \"outfit\": \"" << wardrobe[look.index].key << "\""
              << ",\n  \"gptPurpleEyes\": " << (look.purple?"true":"false")
              << ",\n  \"showStats\": " << (showStats?"true":"false")
              << ",\n  \"keys\": " << keyCount
              << ",\n  \"clicks\": " << clickCount
              << ",\n  \"hideHotkey\": {\"mods\": " << hideHotkeyMods
              << ", \"vk\": " << hideHotkeyVk << "}"
              << ",\n  \"daily\": {";
            bool first=true;
            for(const auto& entry:daily){
                if(!first) f << ",";
                first=false;
                f << "\n    \"" << entry.first << "\": ["
                  << entry.second.first << ", " << entry.second.second << "]";
            }
            if(!daily.empty()) f << "\n  ";
            f << "}\n}\n";
        }
        f.close();
        uiDirty=!f;
        lastSave=GetTickCount64();
        return !uiDirty;
    }
    std::wstring statsText() const {
        return L"键盘 "+std::to_wstring(keyCount)+L"\n鼠标 "+std::to_wstring(clickCount);
    }
    std::wstring settingsCountText() const {
        return L"键盘 "+std::to_wstring(keyCount)+L"   ·   鼠标 "+std::to_wstring(clickCount);
    }
    void updateSettingsCounts(){
        if(settings && IsWindow(settings)){
            HWND label=GetDlgItem(settings,ID_STATS_COUNT);
            if(label) SetWindowTextW(label,settingsCountText().c_str());
        }
    }
    void updateDailyList(){
        if(!settings || !IsWindow(settings)) return;
        HWND list=GetDlgItem(settings,ID_DAILY_LIST);
        if(!list) return;
        SendMessageW(list,LB_RESETCONTENT,0,0);
        if(daily.empty()){
            SendMessageW(list,LB_ADDSTRING,0,reinterpret_cast<LPARAM>(L"暂无记录"));
            return;
        }
        for(auto it=daily.rbegin();it!=daily.rend();++it){
            std::wstring line=widenAscii(it->first)+L"      键盘 "
                +std::to_wstring(it->second.first)+L"   鼠标 "
                +std::to_wstring(it->second.second);
            SendMessageW(list,LB_ADDSTRING,0,reinterpret_cast<LPARAM>(line.c_str()));
        }
    }
    void updateHotkeyButton(){
        if(!settings || !IsWindow(settings)) return;
        HWND button=GetDlgItem(settings,ID_HOTKEY_BTN);
        if(!button) return;
        std::wstring label=capturingHotkey?L"请按下组合键...":hotkeyText(hideHotkeyMods,hideHotkeyVk);
        SetWindowTextW(button,label.c_str());
    }
    void unregisterHideHotkey(){
        if(hotkeyRegistered && hwnd) UnregisterHotKey(hwnd,HOTKEY_ID_HIDE);
        hotkeyRegistered=false;
    }
    void registerHideHotkey(){
        unregisterHideHotkey();
        if(hwnd && hideHotkeyVk &&
           RegisterHotKey(hwnd,HOTKEY_ID_HIDE,hideHotkeyMods|MOD_NOREPEAT,hideHotkeyVk))
            hotkeyRegistered=true;
    }
    bool setHideHotkey(int mods,int vk){
        int oldMods=hideHotkeyMods,oldVk=hideHotkeyVk;
        bool wasRegistered=hotkeyRegistered;
        unregisterHideHotkey();
        if(vk && !RegisterHotKey(hwnd,HOTKEY_ID_HIDE,mods|MOD_NOREPEAT,vk)){
            if(oldVk && wasRegistered &&
               RegisterHotKey(hwnd,HOTKEY_ID_HIDE,oldMods|MOD_NOREPEAT,oldVk))
                hotkeyRegistered=true;
            MessageBoxW(settings?settings:hwnd,L"该快捷键已被其他程序占用，请换一个组合。",
                L"Bongo Cat 设置",MB_ICONWARNING);
            return false;
        }
        if(vk) hotkeyRegistered=true;
        hideHotkeyMods=mods;
        hideHotkeyVk=vk;
        uiDirty=true;
        saveUi();
        updateHotkeyButton();
        return true;
    }
    void beginHotkeyCapture(){
        capturingHotkey=true;
        updateHotkeyButton();
        if(settings && IsWindow(settings)){
            HWND button=GetDlgItem(settings,ID_HOTKEY_BTN);
            if(button) SetFocus(button);
        }
    }
    void endHotkeyCapture(){
        capturingHotkey=false;
        updateHotkeyButton();
    }
    void toggleStatsByHotkey(){
        showStats=!showStats;
        uiDirty=true;
        saveUi();
        if(settings && IsWindow(settings))
            CheckDlgButton(settings,ID_STATS_SHOW,showStats?BST_CHECKED:BST_UNCHECKED);
        refresh(true);
    }
    void setAutostart(bool enabled){
        if(isDlcMode) return;
        if(!setAutostartEnabled(enabled))
            MessageBoxW(settings?settings:hwnd,L"无法修改开机自启设置，请检查当前用户权限。",
                L"Bongo Cat 设置",MB_ICONERROR);
        if(settings && IsWindow(settings))
            CheckDlgButton(settings,ID_AUTOSTART,autostartEnabled()?BST_CHECKED:BST_UNCHECKED);
    }
    bool pollStats(){
        Keys down{};
        for(int vk=1;vk<=254;++vk) down[vk]=(GetAsyncKeyState(vk)&0x8000)!=0;
        if(!statsArmed){
            statsPrevious=down;
            statsArmed=true;
            return false;
        }
        const bool rolled=selectDay(todayKey());
        bool changed=countInputEdges(down,statsPrevious,keyCount,clickCount);
        if(changed){
            daily[day]={keyCount,clickCount};
            while(daily.size()>180) daily.erase(daily.begin());
        }
        if(changed || rolled){
            uiDirty=true;
            updateSettingsCounts();
            updateDailyList();
        }
        uint64_t now=GetTickCount64();
        if(uiDirty && now-lastSave>=5000) saveUi();
        return changed || rolled;
    }
    void refresh(bool force=false){
        Keys keys{};
        for(int k:model.watched) keys[k]=GetAsyncKeyState(k)&0x8000;
        Point grip=model.offsets[58];
        if(model.standard){
            POINT p{};
            MONITORINFO info{};
            info.cbSize=sizeof(info);
            if(GetCursorPos(&p) && GetMonitorInfoW(MonitorFromPoint(p,MONITOR_DEFAULTTONEAREST),&info)){
                RECT r=info.rcMonitor;
                grip=model.gripAt(double(p.x-r.left)/std::max(1L,r.right-r.left-1),
                                  double(p.y-r.top)/std::max(1L,r.bottom-r.top-1));
            }
        }
        bool statsChanged=pollStats();
        uint64_t now=GetTickCount64();
        bool changed=model.advance(keys,grip,now-started);
        if(!(force || changed || statsChanged)) return;
        model.paint(surface.pixels);
        int ow=winW(),oh=winH();
        uint32_t* output=surface.pixels;
        HDC outputDc=surface.dc;
        if(scalePercent!=100){
            scaleMap.apply(surface.pixels,scaledSurface.pixels);
            output=scaledSurface.pixels;
            outputDc=scaledSurface.dc;
        }
        if(showStats) drawStatsOverlay(output,ow,oh,scalePercent,statsText(),statsMask,&model.body);
        if(model.desktop){
            SIZE size{ow,oh}; POINT origin{};
            BLENDFUNCTION blend{AC_SRC_OVER,0,255,AC_SRC_ALPHA};
            UpdateLayeredWindow(hwnd,nullptr,nullptr,&size,outputDc,&origin,0,&blend,ULW_ALPHA);
        }else InvalidateRect(hwnd,nullptr,FALSE);
    }
    void resizeToScale(int newScale){
        if(newScale==scalePercent) return;
        scalePercent=newScale;
        DWORD style=model.desktop?WS_POPUP:WS_CAPTION|WS_SYSMENU|WS_MINIMIZEBOX;
        DWORD ex=(model.desktop?WS_EX_LAYERED|WS_EX_TOOLWINDOW:0)|(model.top?WS_EX_TOPMOST:0);
        RECT current{}; GetWindowRect(hwnd,&current);
        RECT bounds{0,0,winW(),winH()};
        AdjustWindowRectEx(&bounds,style,FALSE,ex);
        int outerW=bounds.right-bounds.left;
        int outerH=bounds.bottom-bounds.top;
        int nx=current.right-outerW;
        int ny=current.bottom-outerH;
        SetWindowPos(hwnd,nullptr,nx,ny,outerW,outerH,SWP_NOZORDER|SWP_NOACTIVATE);
        scaleMap.prepare(W,H,winW(),winH());
        if(scalePercent==100) scaledSurface.reset(0,0);
        else scaledSurface.reset(winW(),winH());
    }
    void setScalePercent(int value,bool fromEdit){
        value=std::clamp(value,MIN_SCALE,MAX_SCALE);
        if(value!=scalePercent){
            resizeToScale(value);
            uiDirty=true;
            saveUi();
            refresh(true);
        }
        if(settings && IsWindow(settings)){
            syncingScale=true;
            HWND slider=GetDlgItem(settings,ID_SCALE_SLIDER);
            if(slider) SendMessageW(slider,TBM_SETPOS,TRUE,value);
            if(!fromEdit){
                HWND edit=GetDlgItem(settings,ID_SCALE_EDIT);
                if(edit) SetWindowTextW(edit,std::to_wstring(value).c_str());
            }
            syncingScale=false;
        }
    }
    void onSliderScroll(){
        if(syncingScale || !settings) return;
        HWND slider=GetDlgItem(settings,ID_SCALE_SLIDER);
        if(!slider) return;
        int value=int(SendMessageW(slider,TBM_GETPOS,0,0));
        setScalePercent(value,false);
    }
    void onScaleEditChanged(){
        if(syncingScale || !settings) return;
        HWND edit=GetDlgItem(settings,ID_SCALE_EDIT);
        if(!edit) return;
        wchar_t buffer[32]{};
        GetWindowTextW(edit,buffer,32);
        int value=parseScalePercent(buffer);
        if(value>=MIN_SCALE && value<=MAX_SCALE) setScalePercent(value,true);
    }
    void onScaleEditCommit(){
        if(syncingScale || !settings) return;
        HWND edit=GetDlgItem(settings,ID_SCALE_EDIT);
        if(!edit) return;
        wchar_t buffer[32]{};
        GetWindowTextW(edit,buffer,32);
        int value=parseScalePercent(buffer);
        if(value<0) value=scalePercent;
        value=std::clamp(value,MIN_SCALE,MAX_SCALE);
        setScalePercent(value,true);
        syncingScale=true;
        SetWindowTextW(edit,std::to_wstring(scalePercent).c_str());
        syncingScale=false;
    }
    void setShowStats(bool enabled){
        if(showStats==enabled) return;
        showStats=enabled;
        uiDirty=true;
        saveUi();
        refresh(true);
    }
    void resetStats(){
        keyCount=0; clickCount=0;
        daily.clear();
        uiDirty=true;
        saveUi();
        updateSettingsCounts();
        updateDailyList();
        refresh(true);
    }
    void switchMode(int mode){
        if((mode==1)==model.standard) return;
        const wchar_t* preset=mode==1?L"config_standard.json":L"config_keyboard.json";
        if(!CopyFileW(preset,L"config.json",FALSE)){
            MessageBoxW(settings?settings:hwnd,L"切换模式失败：无法写入 config.json",L"Bongo Cat 设置",MB_ICONERROR);
            return;
        }
        saveUi();
        reload=true;
        PostMessageW(hwnd,WM_CLOSE,0,0);
    }
    void selectLook(){
        int index=int(SendDlgItemMessageW(settings,ID_OUTFIT,CB_GETCURSEL,0,0));
        if(index<0 || index>=int(std::size(wardrobe))) return;
        Look next=look;
        next.index=index;
        next.purple=IsDlgButtonChecked(settings,ID_PURPLE)==BST_CHECKED;
        if(next.index==look.index && next.purple==look.purple) return;
        try{
            Model updated(config("config.json"),next);
            updated.top=model.top;
            model=std::move(updated);
            look=next;
            EnableWindow(GetDlgItem(settings,ID_PURPLE),look.dragon());
            refresh(true);
            if(!saveUi())
                MessageBoxW(settings,L"已切换形象，但无法保存 ui.json。请检查目录写入权限。",L"Bongo Cat",MB_ICONWARNING);
        }catch(const std::exception&){
            SendDlgItemMessageW(settings,ID_OUTFIT,CB_SETCURSEL,look.index,0);
            CheckDlgButton(settings,ID_PURPLE,look.purple?BST_CHECKED:BST_UNCHECKED);
            MessageBoxW(settings,L"无法载入形象，请检查当前配置。",L"Bongo Cat",MB_ICONERROR);
        }
    }
    void openSettings(){
        if(settings && IsWindow(settings)){
            ShowWindow(settings,SW_SHOWNORMAL);
            SetForegroundWindow(settings);
            return;
        }
        RECT area{}; SystemParametersInfoW(SPI_GETWORKAREA,0,&area,0);
        int clientW=380,clientH=478;
        DWORD style=WS_OVERLAPPED|WS_CAPTION|WS_SYSMENU;
        RECT bounds{0,0,clientW,clientH};
        AdjustWindowRectEx(&bounds,style,FALSE,0);
        int outerW=bounds.right-bounds.left, outerH=bounds.bottom-bounds.top;
        int x=area.left+std::max(0,(int(area.right-area.left)-outerW)/2);
        int y=area.top+std::max(0,(int(area.bottom-area.top)-outerH)/2);
        HINSTANCE instance=GetModuleHandleW(nullptr);
        settings=CreateWindowExW(0,L"FeiyuSettings",L"Bongo Cat 设置",style,x,y,outerW,outerH,
            hwnd,nullptr,instance,nullptr);
        if(!settings) return;
        SetWindowLongPtrW(settings,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(this));
        int offsetY=0;
        auto add=[&](const wchar_t* cls,const wchar_t* text,DWORD style2,int id,
                     int cx,int cy,int cw,int ch){
            HWND control=CreateWindowExW(0,cls,text,WS_CHILD|WS_VISIBLE|style2,cx,cy+offsetY,cw,ch,
                settings,reinterpret_cast<HMENU>(static_cast<INT_PTR>(id)),instance,nullptr);
            if(control && uiFont) SendMessageW(control,WM_SETFONT,reinterpret_cast<WPARAM>(uiFont),TRUE);
            return control;
        };
        add(L"STATIC",L"形象",0,0,18,18,38,20);
        HWND choices=add(L"COMBOBOX",L"",CBS_DROPDOWNLIST|WS_TABSTOP,ID_OUTFIT,60,14,174,262);
        for(const auto& item:wardrobe)
            SendMessageW(choices,CB_ADDSTRING,0,reinterpret_cast<LPARAM>(item.label));
        SendMessageW(choices,CB_SETCURSEL,look.index,0);
        add(L"BUTTON",L"GPT 紫色大眼",BS_AUTOCHECKBOX|WS_TABSTOP,ID_PURPLE,244,14,122,24);
        CheckDlgButton(settings,ID_PURPLE,look.purple?BST_CHECKED:BST_UNCHECKED);
        EnableWindow(GetDlgItem(settings,ID_PURPLE),look.dragon());
        offsetY=48;
        add(L"STATIC",L"显示模式",0,0,18,14,120,20);
        add(L"BUTTON",L"键鼠模式",BS_AUTORADIOBUTTON|WS_GROUP,ID_MODE_STANDARD,34,36,100,22);
        add(L"BUTTON",L"双手键盘",BS_AUTORADIOBUTTON,ID_MODE_KEYBOARD,150,36,110,22);
        CheckRadioButton(settings,ID_MODE_STANDARD,ID_MODE_KEYBOARD,
            model.standard?ID_MODE_STANDARD:ID_MODE_KEYBOARD);
        add(L"STATIC",L"窗口大小",0,0,18,70,80,20);
        HWND slider=add(L"msctls_trackbar32",L"",TBS_HORZ|TBS_AUTOTICKS|WS_TABSTOP,
            ID_SCALE_SLIDER,18,88,200,30);
        SendMessageW(slider,TBM_SETRANGE,TRUE,MAKELONG(MIN_SCALE,MAX_SCALE));
        SendMessageW(slider,TBM_SETTICFREQ,25,0);
        SendMessageW(slider,TBM_SETLINESIZE,0,5);
        SendMessageW(slider,TBM_SETPAGESIZE,0,25);
        SendMessageW(slider,TBM_SETPOS,TRUE,scalePercent);
        std::wstring initialScale=std::to_wstring(scalePercent);
        add(L"EDIT",initialScale.c_str(),ES_NUMBER|ES_AUTOHSCROLL|ES_CENTER|WS_BORDER,
            ID_SCALE_EDIT,238,92,46,24);
        add(L"STATIC",L"%",0,ID_SCALE_UNIT,288,95,18,20);
        add(L"STATIC",L"50%",0,0,18,118,40,16);
        add(L"STATIC",L"200%",0,0,178,118,46,16);
        add(L"BUTTON",L"显示今日键盘 / 鼠标点击统计",BS_AUTOCHECKBOX|WS_GROUP,ID_STATS_SHOW,18,136,300,22);
        CheckDlgButton(settings,ID_STATS_SHOW,showStats?BST_CHECKED:BST_UNCHECKED);
        add(L"STATIC",L"隐藏/显示统计快捷键",0,0,18,168,155,20);
        std::wstring hotkeyLabel=hotkeyText(hideHotkeyMods,hideHotkeyVk);
        HWND hotkeyButton=add(L"BUTTON",hotkeyLabel.c_str(),BS_PUSHBUTTON|WS_TABSTOP,
            ID_HOTKEY_BTN,176,162,180,28);
        SetWindowSubclass(hotkeyButton,hotkeyButtonProc,1,reinterpret_cast<DWORD_PTR>(this));
        add(L"STATIC",L"点击后按新组合键，Backspace 清除，Esc 取消",0,0,18,194,340,18);
        if(!isDlcMode){
            add(L"BUTTON",L"开机自启（随 Windows 启动）",BS_AUTOCHECKBOX,ID_AUTOSTART,18,220,300,22);
            CheckDlgButton(settings,ID_AUTOSTART,autostartEnabled()?BST_CHECKED:BST_UNCHECKED);
        }else{
            add(L"STATIC",L"开机自启由 PetCore 宿主管理",0,0,18,220,300,20);
        }
        add(L"STATIC",L"每日按键与鼠标点击记录",0,0,18,250,240,20);
        add(L"LISTBOX",L"",WS_BORDER|WS_VSCROLL|LBS_NOINTEGRALHEIGHT,
            ID_DAILY_LIST,18,270,344,104);
        add(L"BUTTON",L"统计清零",BS_PUSHBUTTON,ID_STATS_RESET,18,386,90,28);
        add(L"STATIC",L"",0,ID_STATS_COUNT,120,392,150,20);
        add(L"BUTTON",L"关闭",BS_DEFPUSHBUTTON,ID_CLOSE,284,386,78,28);
        updateSettingsCounts();
        updateDailyList();
        ShowWindow(settings,SW_SHOWNORMAL);
        SetForegroundWindow(settings);
    }
    void menu(){
        HMENU menu=CreatePopupMenu();
        HMENU expressions=CreatePopupMenu();
        const wchar_t* names[]={L"默认",L"笑眼",L"星星眼",L"傲娇",L"困倦"};
        for(int i=0;i<=4;++i){
            const auto& combo=i==0?model.clear:model.faces[i-1].combo;
            std::wstring label=names[i];
            if(combo.size()==2 && combo[0]==VK_MENU && combo[1]>='0' && combo[1]<='9')
                label+=L"\tAlt+"+std::wstring(1,wchar_t(combo[1]));
            AppendMenuW(expressions,MF_STRING|(model.state.face==i-1?MF_CHECKED:0),10+i,label.c_str());
        }
        AppendMenuW(menu,MF_POPUP,reinterpret_cast<UINT_PTR>(expressions),L"表情");
        AppendMenuW(menu,MF_STRING,4,L"设置...");
        AppendMenuW(menu,MF_STRING,1,L"重载配置  Ctrl+R");
        AppendMenuW(menu,MF_STRING|(model.top?MF_CHECKED:0),2,L"置顶");
        AppendMenuW(menu,MF_SEPARATOR,0,nullptr);
        AppendMenuW(menu,MF_STRING,3,L"退出 Bongo Cat");
        POINT pt{}; GetCursorPos(&pt);
        SetForegroundWindow(hwnd);
        TrackPopupMenu(menu,TPM_RIGHTBUTTON,pt.x,pt.y,0,hwnd,nullptr);
        DestroyMenu(menu);
    }
    void menuCommand(int id){
        if(id>=10 && id<=14){
            model.chooseFace(id-11);
            refresh();
        }else if(id==4){
            openSettings();
        }else if(id==2){
            model.top=!model.top;
            SetWindowPos(hwnd,model.top?HWND_TOPMOST:HWND_NOTOPMOST,0,0,0,0,SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE);
        }else if(id==1 || id==3){
            reload=id==1;
            PostMessageW(hwnd,WM_CLOSE,0,0);
        }
    }
};

LRESULT CALLBACK settingsProc(HWND h,UINT msg,WPARAM wp,LPARAM lp){
    auto app=reinterpret_cast<App*>(GetWindowLongPtrW(h,GWLP_USERDATA));
    switch(msg){
        case WM_COMMAND:
            if(app){
                int id=LOWORD(wp), code=HIWORD(wp);
                if((id==ID_OUTFIT && code==CBN_SELCHANGE) || (id==ID_PURPLE && code==BN_CLICKED))
                    app->selectLook();
                else if(id==ID_MODE_STANDARD && code==BN_CLICKED) app->switchMode(1);
                else if(id==ID_MODE_KEYBOARD && code==BN_CLICKED) app->switchMode(2);
                else if(id==ID_SCALE_EDIT && code==EN_CHANGE){
                    app->onScaleEditChanged();
                }else if(id==ID_SCALE_EDIT && code==EN_KILLFOCUS){
                    app->onScaleEditCommit();
                }else if(id==ID_SCALE_EDIT && code==EN_SETFOCUS){
                    HWND edit=GetDlgItem(h,ID_SCALE_EDIT);
                    if(edit) SendMessageW(edit,EM_SETSEL,0,-1);
                }else if(id==ID_STATS_SHOW && code==BN_CLICKED){
                    app->setShowStats(IsDlgButtonChecked(h,ID_STATS_SHOW)==BST_CHECKED);
                }else if(id==ID_STATS_RESET && code==BN_CLICKED){
                    app->resetStats();
                }else if(id==ID_AUTOSTART && code==BN_CLICKED){
                    app->setAutostart(IsDlgButtonChecked(h,ID_AUTOSTART)==BST_CHECKED);
                }else if(id==ID_HOTKEY_BTN && code==BN_CLICKED){
                    app->beginHotkeyCapture();
                }else if(id==ID_CLOSE && code==BN_CLICKED){
                    DestroyWindow(h);
                }
            }
            return 0;
        case WM_HSCROLL:
            if(app && lp){
                HWND control=reinterpret_cast<HWND>(lp);
                if(GetDlgCtrlID(control)==ID_SCALE_SLIDER) app->onSliderScroll();
            }
            return 0;
        case WM_CTLCOLORSTATIC:
            if(settingsBrush){
                SetBkColor(reinterpret_cast<HDC>(wp),RGB(246,248,253));
                return reinterpret_cast<LRESULT>(settingsBrush);
            }
            break;
        case WM_CLOSE:
            DestroyWindow(h);
            return 0;
        case WM_DESTROY:
            if(app) app->settings=nullptr;
            return 0;
    }
    return DefWindowProcW(h,msg,wp,lp);
}
LRESULT CALLBACK hotkeyButtonProc(HWND h,UINT msg,WPARAM wp,LPARAM lp,
                                   UINT_PTR id,DWORD_PTR ref){
    auto app=reinterpret_cast<App*>(ref);
    if(msg==WM_NCDESTROY){
        RemoveWindowSubclass(h,hotkeyButtonProc,id);
        return DefSubclassProc(h,msg,wp,lp);
    }
    if(app && app->capturingHotkey){
        if(msg==WM_KEYDOWN || msg==WM_SYSKEYDOWN){
            int vk=int(wp);
            if(vk==VK_ESCAPE){app->endHotkeyCapture();return 0;}
            if(vk==VK_BACK || vk==VK_DELETE){
                if(app->setHideHotkey(0,0)) app->endHotkeyCapture();
                return 0;
            }
            if(vk==VK_CONTROL || vk==VK_MENU || vk==VK_SHIFT ||
               vk==VK_LCONTROL || vk==VK_RCONTROL || vk==VK_LMENU ||
               vk==VK_RMENU || vk==VK_LSHIFT || vk==VK_RSHIFT ||
               vk==VK_LWIN || vk==VK_RWIN || vk==VK_CAPITAL)
                return 0;
            int mods=0;
            if(GetKeyState(VK_CONTROL)&0x8000) mods|=MOD_CONTROL;
            if(GetKeyState(VK_MENU)&0x8000) mods|=MOD_ALT;
            if(GetKeyState(VK_SHIFT)&0x8000) mods|=MOD_SHIFT;
            if((GetKeyState(VK_LWIN)&0x8000) || (GetKeyState(VK_RWIN)&0x8000)) mods|=MOD_WIN;
            if(mods==0 && !(vk>=VK_F1 && vk<=VK_F24)){
                SetWindowTextW(h,L"需按住 Ctrl/Alt/Shift");
                return 0;
            }
            app->setHideHotkey(mods,vk);
            app->endHotkeyCapture();
            return 0;
        }
        if(msg==WM_KEYUP || msg==WM_SYSKEYUP || msg==WM_CHAR) return 0;
    }
    return DefSubclassProc(h,msg,wp,lp);
}
LRESULT CALLBACK proc(HWND h,UINT msg,WPARAM wp,LPARAM lp){
    auto app=reinterpret_cast<App*>(GetWindowLongPtrW(h,GWLP_USERDATA));
    if(!app) return DefWindowProcW(h,msg,wp,lp);
    switch(msg){
        case WM_TIMER: app->refresh();return 0;
        case WM_COMMAND:
            if(!lp && HIWORD(wp)==0) app->menuCommand(LOWORD(wp));
            return 0;
        case WM_HOTKEY:
            if(wp==HOTKEY_ID_HIDE) app->toggleStatsByHotkey();
            return 0;
        case WM_KEYDOWN:
            if(wp=='R' && (GetKeyState(VK_CONTROL)&0x8000)){
                app->reload=true; PostMessageW(h,WM_CLOSE,0,0);
            }
            return 0;
        case WM_LBUTTONDOWN:
            ReleaseCapture(); SendMessageW(h,WM_NCLBUTTONDOWN,HTCAPTION,lp);return 0;
        case WM_RBUTTONUP: app->menu();return 0;
        case trayMessage:
            if(lp==WM_RBUTTONUP || lp==WM_LBUTTONUP) app->menu();
            return 0;
        case WM_PAINT:{
            PAINTSTRUCT ps{};
            HDC dc=BeginPaint(h,&ps);
            if(!app->model.desktop){
                if(app->scalePercent==100) BitBlt(dc,0,0,W,H,app->surface.dc,0,0,SRCCOPY);
                else BitBlt(dc,0,0,app->winW(),app->winH(),app->scaledSurface.dc,0,0,SRCCOPY);
            }
            EndPaint(h,&ps);return 0;
        }
        case WM_DESTROY:
            KillTimer(h,1);
            app->unregisterHideHotkey();
            if(app->settings && IsWindow(app->settings)) DestroyWindow(app->settings);
            Shell_NotifyIconW(NIM_DELETE,&app->tray);
            PostQuitMessage(0);return 0;
    }
    return DefWindowProcW(h,msg,wp,lp);
}
}
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE,PWSTR,int){
    try{
        SetProcessDPIAware();
        wchar_t path[32768];
        GetModuleFileNameW(nullptr,path,32768);
        *wcsrchr(path,L'\\')=0;
        if(!SetCurrentDirectoryW(path)) return 1;
        wchar_t dlc[8]{};
        isDlcMode=GetEnvironmentVariableW(L"FEIYU_DLC",dlc,8)>0 && dlc[0]==L'1';
        WNDCLASSW wc{};
        wc.hInstance=instance; wc.lpfnWndProc=proc;
        wc.lpszClassName=L"FeiyuMver";
        wc.hIcon=LoadIconW(instance,MAKEINTRESOURCEW(1));
        wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);
        if(!RegisterClassW(&wc)) return 2;
        INITCOMMONCONTROLSEX common{sizeof(common),ICC_BAR_CLASSES};
        InitCommonControlsEx(&common);
        settingsBrush=CreateSolidBrush(RGB(246,248,253));
        WNDCLASSW swc{};
        swc.hInstance=instance; swc.lpfnWndProc=settingsProc;
        swc.lpszClassName=L"FeiyuSettings";
        swc.hIcon=wc.hIcon;
        swc.hCursor=LoadCursorW(nullptr,IDC_ARROW);
        swc.hbrBackground=settingsBrush;
        if(!RegisterClassW(&swc)) return 2;
        RECT area{};
        SystemParametersInfoW(SPI_GETWORKAREA,0,&area,0);
        int x=0,y=0;
        bool first=true;
        for(;;){
            App app;
            int cw=app.winW(),ch=app.winH();
            if(first){
                x=area.right-cw-12;
                y=area.bottom-ch-12;
                first=false;
            }
            DWORD style=app.model.desktop?WS_POPUP:WS_CAPTION|WS_SYSMENU|WS_MINIMIZEBOX;
            DWORD ex=(app.model.desktop?WS_EX_LAYERED|WS_EX_TOOLWINDOW:0)|(app.model.top?WS_EX_TOPMOST:0);
            RECT bounds{0,0,cw,ch};
            AdjustWindowRectEx(&bounds,style,FALSE,ex);
            HWND h=CreateWindowExW(ex,wc.lpszClassName,L"Bongo Cat Mver · 肥鱼",style,x,y,
                bounds.right-bounds.left,bounds.bottom-bounds.top,nullptr,nullptr,instance,nullptr);
            if(!h) return 3;
            app.hwnd=h;
            SetWindowLongPtrW(h,GWLP_USERDATA,reinterpret_cast<LONG_PTR>(&app));
            app.registerHideHotkey();
            app.tray.cbSize=sizeof(app.tray); app.tray.hWnd=h; app.tray.uID=1;
            app.tray.uFlags=NIF_MESSAGE|NIF_ICON|NIF_TIP;
            app.tray.uCallbackMessage=trayMessage; app.tray.hIcon=wc.hIcon;
            wcscpy_s(app.tray.szTip,L"肥鱼 · Bongo Cat Mver");
            Shell_NotifyIconW(NIM_ADD,&app.tray);
            app.refresh(true);
            ShowWindow(h,SW_SHOWNOACTIVATE);
            if(!SetTimer(h,1,app.model.interval,nullptr)){DestroyWindow(h);return 5;}
            MSG msg{};
            while(GetMessageW(&msg,nullptr,0,0)>0){
                TranslateMessage(&msg); DispatchMessageW(&msg);
                if(app.reload && GetWindowRect(h,&bounds)){x=bounds.left;y=bounds.top;}
            }
            if(!app.reload) return 0;
        }
    }catch(const std::exception& e){
        MessageBoxA(nullptr,e.what(),"Feiyu Mver - check config.json",MB_ICONERROR);
        return 4;
    }
}
