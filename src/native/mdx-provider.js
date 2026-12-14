import { inject, unref } from 'vue';
export const mdxKey=Symbol('statistics MDX components');
export function useMDXComponents(){return unref(inject(mdxKey,{}));}
