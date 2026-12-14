import{defineComponent,h}from'vue';import{useRoute}from'vue-router';import{PageIdentity}from'@phenomcanvas/ui-vue';import{siteHomeFor}from'../backNav';
export default defineComponent({inheritAttrs:false,setup(_, {attrs,slots}){const route=useRoute();return()=>h(PageIdentity,{...attrs,eyebrowBack:attrs.eyebrowBack??siteHomeFor(route.path)},slots);}});
