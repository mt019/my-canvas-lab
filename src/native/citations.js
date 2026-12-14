import { inject } from 'vue';
export const citationKey = Symbol('statistics citations');
export function useCiteNumber(id, enabled=true) {
 const registry=inject(citationKey, null);
 if (!enabled || !id || !registry) return null;
 if (!registry.has(id)) registry.set(id,registry.size+1);
 return registry.get(id);
}
