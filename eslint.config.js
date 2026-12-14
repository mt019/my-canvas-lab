import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
// JSX is compiled as native Vue. Mark component references as variable uses without React lint plugins.
const jsx = {rules:{'uses-components':{create(context){return{JSXOpeningElement(node){let tag=node.name;while(tag.type==='JSXMemberExpression')tag=tag.object;if(tag.type==='JSXIdentifier'&&/^[A-Z]/.test(tag.name))context.sourceCode.markVariableAsUsed(tag.name,node);}};}}}};
export default tseslint.config(
 {ignores:['dist/**','node_modules/**','vendor/**','api/**','public/scripts/**','greasyfork/**']},
 {files:['**/*.{js,jsx}'],extends:[js.configs.recommended],languageOptions:{ecmaVersion:2022,sourceType:'module',globals:{...globals.browser,...globals.node},parserOptions:{ecmaFeatures:{jsx:true}}},plugins:{'canvas-jsx':jsx},rules:{'canvas-jsx/uses-components':'error','no-unused-vars':['warn',{argsIgnorePattern:'^_'}]}},
 {files:['**/*.{ts,tsx}'],extends:[...tseslint.configs.recommended],languageOptions:{globals:globals.browser}},
);
