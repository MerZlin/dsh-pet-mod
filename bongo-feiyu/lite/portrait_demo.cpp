#include "feiyu.cpp"
#include <iostream>
#include <cassert>
#include <chrono>
#include <psapi.h>
static size_t residentKiB(){
    PROCESS_MEMORY_COUNTERS info{};
    assert(GetProcessMemoryInfo(GetCurrentProcess(),&info,sizeof(info)));
    return info.WorkingSetSize/1024;
}
int main(){
 std::vector<uint32_t> pixels(W*H);
 std::ofstream anim("motion.bgra",std::ios::binary), blink("blink.bgra",std::ios::binary);
 int n=0, checks=0;
 for(int i=0;i<int(std::size(wardrobe));++i){
  for(int m:{1,2}){
   Look look; look.index=i;
   auto cfg=config(m==1?"config_standard.json":"config_keyboard.json");
   Model test(cfg,look);
   for(size_t j=0;j<test.lights.size();j++){
    Keys k{}; for(auto vk:test.lights[j].combo)k[vk]=true;
    test.advance(k,58,j*100);assert(test.state.lights==(uint64_t(1)<<j));test.paint(pixels.data());test.advance({},58,j*100+70);checks++;
   }
  }
  if(i<4)continue;
  {
   for(int m:{1,2}){
    Look look;look.index=i;
    auto cfg=config(m==1?"config_standard.json":"config_keyboard.json");Model model(cfg,look);
    for(int t:{0,1700,1750,1820,1900}){
     model.advance({},58,t);model.state.dy8=0;model.paint(pixels.data());blink.write((char*)pixels.data(),W*H*4);
    }
    Model scene(cfg,look);
    for(int j=0;j<100;j++){
     if(j>=40 && (j-40)%13==0)scene.chooseFace((j-40)/13<4?(j-40)/13:-1);
     Keys keys{};if(j%11<4)keys["AIFK"[(j/11)%4]]=true;if(j%13<3)keys['J']=true;if(m==1&&j%22<4)keys[1]=true;
     double a=6.2831853*j/50;scene.advance(keys,scene.gripAt(.5+.42*sin(a),.5+.38*sin(a*2)),j*50);
     scene.paint(pixels.data());anim.write((char*)pixels.data(),W*H*4);n++;
    }
   }
  }
 }
 std::cout<<n<<" native frames, "<<checks<<" key checks"<<std::endl;
 for(int i=4;i<int(std::size(wardrobe));++i){
  for(int m:{1,2}){
   Look look;look.index=i;Model bench(config(m==1?"config_standard.json":"config_keyboard.json"),look);
   bench.advance({},58,0);bench.paint(pixels.data());auto rss=residentKiB();auto t=std::chrono::steady_clock::now();
   for(int j=0;j<3000;j++){Keys keys{};keys['A'+j%26]=true;keys[1]=j%2;bench.advance(keys,j%117,j*16);bench.paint(pixels.data());}
   double elapsed=std::chrono::duration<double,std::micro>(std::chrono::steady_clock::now()-t).count()/3000;
   std::cout<<i<<" mode="<<m<<" us/frame="<<elapsed<<" rssKiB="<<rss<<" -> "<<residentKiB()<<std::endl;
  }
 }
}
