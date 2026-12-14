import {createApp} from 'vue';
import App,{router} from './App.jsx';
import '@phenomcanvas/ui-vue/tokens.css';
import '@phenomcanvas/ui-vue/styles.css';
import './index.css';
import{bootSitePalette}from'./styles/canvasPalettes.js';
bootSitePalette();const app=createApp(App);app.use(router);router.isReady().then(()=>app.mount('#root'));
