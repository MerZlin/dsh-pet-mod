// Optional headless recording from the test renderer. No hooks, window,
// user input, or user profile are needed for the demonstration.
#pragma once
static void recordHandDemo(){
    std::ofstream stream("hands.bgra",std::ios::binary);
    std::vector<uint32_t> pixels(W*H);
    for(int mode:{1,2}){
        Model scene(config(mode==1?"config_standard.json":"config_keyboard.json"));
        for(int i=0;i<180;++i){
            const int t=i*16;
            Keys down{};
            auto key=[&](int vk,int begin,int end){if(begin<=i && i<end) down[vk]=true;};
            Point pad{.5,.5};
            if(mode==1){
                const int times[]={0,12,35,52,81,109,128,158,180};
                const Point route[]={{.5,.5},{.5,.5},{.04,.26},{.04,.26},
                                     {.98,.72},{.98,.72},{.61,.95},{.5,.5},{.5,.5}};
                for(int n=0;n<8;++n) if(i>=times[n] && i<times[n+1])
                    pad=between(route[n],route[n+1],ease(double(i-times[n])/(times[n+1]-times[n])));
                key(1,36,47); key(VK_DELETE,15,34); key('A',47,63); key('D',61,74);
                key(VK_BACK,78,100); key(2,92,104); key('J',113,128); key(5,137,146); key(VK_DELETE,139,157);
            }else{
                key('F',17,28); key('J',31,45); key('D',50,67); key('K',55,67);
                key('W',79,94); key(VK_BACK,80,96);
                key('M',111,124); key('V',115,127);
                key('G',139,157); key('H',141,158);
            }
            scene.advance(down,scene.gripAt(pad.x,pad.y),t);
            scene.paint(pixels.data());
            stream.write(reinterpret_cast<const char*>(pixels.data()),W*H*4);
        }
    }
    if(!stream) throw std::runtime_error("Could not record hands.bgra");
}
