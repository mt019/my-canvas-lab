import { defineComponent } from 'vue';
import ScriptPage from './_ScriptPage';

/* 落地頁的路由檔。內容全在 _ScriptPage 與 src/data/userscripts.json。 */
const LawItemLabeler = defineComponent({
name: 'LawItemLabeler',
setup(props, { slots }) {

return () => {


return <ScriptPage id="law-item-labeler" />;
};
}
});
export default LawItemLabeler;
