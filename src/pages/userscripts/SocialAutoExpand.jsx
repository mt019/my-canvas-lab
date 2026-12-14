import { defineComponent } from 'vue';
import ScriptPage from './_ScriptPage';

/* 落地頁的路由檔。內容全在 _ScriptPage 與 src/data/userscripts.json。 */
const SocialAutoExpand = defineComponent({
name: 'SocialAutoExpand',
setup(props, { slots }) {

return () => {


return <ScriptPage id="social-auto-expand" />;
};
}
});
export default SocialAutoExpand;
