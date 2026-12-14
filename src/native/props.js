import { Text } from 'vue';
export function readProps(props, slots) {
  const children = props.children ?? slots.default?.();
  const normalize = item => item?.type === Text ? item.children : item;
  return {...props, children: Array.isArray(children) ? (children.length === 1 ? normalize(children[0]) : children.map(normalize)) : children};
}
