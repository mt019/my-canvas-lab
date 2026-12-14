import { defineComponent } from 'vue';
import ScriptPage from './_ScriptPage';

/* 落地頁的路由檔。內容全在 _ScriptPage 與 src/data/userscripts.json。 */
const Fjud = defineComponent({
name: 'Fjud',
setup(props, { slots }) {

return () => {


return <ScriptPage id="fjud" />;
};
}
});
export default Fjud;
