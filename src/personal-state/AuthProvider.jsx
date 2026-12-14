import { computed, defineComponent, inject, onMounted, onScopeDispose, provide, shallowRef } from 'vue';
import { clearPersonalSession, flushPersonalState, setPersonalSession } from './sync';
const AuthContext=Symbol('Canvas personal session');
const url=import.meta.env.VITE_SUPABASE_URL,publishableKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,configured=Boolean(url&&publishableKey);
let clientPromise=null;
function getClient(){if(!configured)return Promise.resolve(null);if(!clientPromise)clientPromise=import('@supabase/supabase-js').then(({createClient})=>createClient(url,publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}));return clientPromise;}
export const AuthProvider=defineComponent({name:'AuthProvider',setup(_, {slots}){
 const user=shallowRef(null),status=shallowRef(configured?'loading':'local'),syncError=shallowRef(null);let active=true,subscription=null,activeClient=null;
 async function adoptSession(session,client){const next=session?.user??null;user.value=next;syncError.value=null;if(!next){clearPersonalSession();status.value=configured?'signed-out':'local';return;}status.value='syncing';try{await setPersonalSession(client,next);if(active)status.value='ready';}catch(error){console.error('personal state sync failed',error);if(active){syncError.value=error;status.value='offline';}}}
 const onOnline=()=>{const current=user.value;if(!current||!activeClient)return;status.value='syncing';flushPersonalState().then(()=>setPersonalSession(activeClient,current)).then(()=>{if(active)status.value='ready';}).catch(error=>{if(active){syncError.value=error;status.value='offline';}});};
 onMounted(()=>{if(!configured)return;getClient().then(client=>{if(!active)return;activeClient=client;client.auth.getSession().then(({data})=>{if(active)adoptSession(data.session,client);});const{data}=client.auth.onAuthStateChange((_event,session)=>window.setTimeout(()=>{if(active)adoptSession(session,client);},0));subscription=data.subscription;});window.addEventListener('online',onOnline);});
 onScopeDispose(()=>{active=false;subscription?.unsubscribe();if(typeof window!=='undefined')window.removeEventListener('online',onOnline);});
 async function signIn(){const client=await getClient();if(!client)return;syncError.value=null;try{const{error}=await client.auth.signInWithOAuth({provider:'github',options:{redirectTo:window.location.href}});if(error)throw error;}catch(error){syncError.value=error;status.value='offline';}}
 async function signOut(){const client=await getClient();if(!client)return;await flushPersonalState().catch(()=>{});await client.auth.signOut();}
 provide(AuthContext,{configured,signedIn:computed(()=>Boolean(user.value)),status,syncError,signIn,signOut});return()=>slots.default?.();
}});
export function useAuth(){const value=inject(AuthContext);if(!value)throw new Error('useAuth must be used inside AuthProvider');return value;}
