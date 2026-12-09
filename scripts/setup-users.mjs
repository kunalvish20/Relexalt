import {createClient} from '@supabase/supabase-js';
import {loginDomain} from '../src/finance.js';
const {VITE_SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:key}=process.env;
if(!url||!key)throw Error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.');
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const domain=loginDomain(process.env.VITE_LOGIN_DOMAIN);
const {data:branch,error:be}=await db.from('branches').select('id').eq('name','Main Branch').single();if(be)throw Error('Run supabase/schema.sql first: '+be.message);
const users=[['admin','admin','Admin',process.env.ADMIN_PASSWORD],['principal','principal','Principal',process.env.PRINCIPAL_PASSWORD],['teacher','teacher','Teacher',process.env.TEACHER_PASSWORD],['student','student','Student',process.env.STUDENT_PASSWORD]];
if(users.some(([, , ,password])=>!password))throw Error('Set all four password variables in .env.local first.');
for(const [login,role,display_name,password] of users){const email=`${login}@${domain}`;let user;for(let page=1;;page++){const {data,error}=await db.auth.admin.listUsers({page,perPage:100});if(error)throw error;user=data.users.find(u=>u.email===email);if(user||data.users.length<100)break;}
 if(!user){const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true});if(error)throw error;user=data.user;}else{const {data:existing,error:pe}=await db.from('profiles').select('role,branch_id').eq('id',user.id).maybeSingle();if(pe)throw pe;if(!existing||existing.role!==role)throw Error(`${login}: existing identity has no matching role; verify manually before provisioning.`);console.log(`${login}: existing auth user; password and profile unchanged`);continue;}
 const {error}=await db.from('profiles').upsert({id:user.id,role,display_name,username:login,branch_id:['admin','principal'].includes(role)?null:branch.id});if(error)throw error;console.log(`${login}: ${role} profile ready`);
}
console.log('Provisioning complete. Remove the service role key from .env before running/deploying the frontend.');
