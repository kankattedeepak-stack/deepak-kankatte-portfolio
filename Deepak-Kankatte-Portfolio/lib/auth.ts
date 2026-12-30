import { env } from 'cloudflare:workers';

export const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}});
export const fail=(error:string,status=400)=>reply({error},status);

// The hosting gateway signs in the visitor and provides the identity headers.
// Only the configured owner is allowed to read unpublished notes or submit a write.
export function owner(req:Request) {
  const expected=env.OWNER_EMAIL?.trim().toLowerCase();
  return Boolean(expected && req.headers.get('oai-authenticated-user-id') &&
    req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()===expected);
}

export function browserRequest(req:Request){
  const origin=req.headers.get('origin');
  return !!origin && origin===new URL(req.url).origin && req.headers.get('content-type')?.split(';')[0].trim()==='application/json';
}
