import { buildResume, resumeFilename } from '@/lib/resume';
import { resumeData } from '@/lib/resume-data';

export const dynamic = 'force-dynamic';
export async function GET(){
  const data=await resumeData();
  const bytes=await buildResume(data);
  return new Response(new Uint8Array(bytes),{headers:{
    'Content-Type':'application/pdf',
    'Content-Disposition':'attachment; filename="'+resumeFilename+'"',
    'Cache-Control':'private, no-store, max-age=0, must-revalidate',
    'CDN-Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',
    'X-Robots-Tag':'noindex',
  }});
}
