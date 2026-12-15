import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.merzlin.travelfeiyu",
  appName: "旅行肥鱼",
  webDir: "dist",
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    backgroundColor: "#faf8f3",
  },
};

export default config;
