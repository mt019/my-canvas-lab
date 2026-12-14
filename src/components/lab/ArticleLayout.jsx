import{defineComponent,h}from'vue';import{useRoute}from'vue-router';import{ArticleLayout}from'@phenomcanvas/ui-vue';import{siteHomeFor}from'../../backNav';
export default defineComponent({inheritAttrs:false,setup(_, {attrs,slots}){const route=useRoute();return()=>h(ArticleLayout,{...attrs,eyebrowBack:attrs.eyebrowBack??siteHomeFor(route.path)},slots);}});
