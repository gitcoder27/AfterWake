import {defineConfig} from 'vite';
export default defineConfig({base:'./', build:{target:'es2022', cssCodeSplit:false, modulePreload:false, assetsInlineLimit:20000}, server:{host:'127.0.0.1'}});
