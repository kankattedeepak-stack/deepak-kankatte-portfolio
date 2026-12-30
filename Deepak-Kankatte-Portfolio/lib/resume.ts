import { PDFDocument, PDFName, PDFString, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { Buffer } from 'node:buffer';
import fonts from './resume-fonts.json';
import { githubUrl, profile, leetcodeUsername } from './profile';
import { showcase, isSelected } from './showcase';
import { TTL } from './public-data';
import type { PublicData, Repo } from './types';
import {featureCopy} from './project-copy';

export const resumeFilename = 'Deepak_Kankatte_Resume.pdf';
const site = 'https://deepak-kankatte.lenskart-vis-3085.chatgpt.site';
const projects = [
  [
    'Built a conversational eyewear assistant that checks frame fit, prescription compatibility, stock, delivery dates and the full price against a shopper’s requirements.',
    'Added a final stock check before reservation. If the last pair sells, the assistant explains the change and asks the shopper to approve an alternative.',
    'Tested 1,000 requests against 10,000 simulated products. All 640 completed carts met the tested constraints. The assistant correctly reported no match for the other 360 requests.',
  ],
  [
    'Trained a logistic regression model to estimate return risk before shipping using seven features, including order value, delivery time and past returns.',
    'Built a FastAPI endpoint that explains each score and logs decisions in a CSV file. Routed orders with missing inputs to a reviewer without assigning a score.',
    'Compared review costs on 1,200 synthetic orders, assuming INR 150 per false alarm and the full order value for each missed return.',
  ],
] as const;
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function indiaDate(iso: string, now: number) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t) || t < Date.UTC(2000,0,1) || t > now+300000) return '';
  const d = new Date(t + 19800000);
  return [d.getUTCDate(), months[d.getUTCMonth()], d.getUTCFullYear()].join(' ');
}

// Use only structured feature descriptions and approved project facts.
// Do not place raw logs, user URLs or free-form notes in the PDF.
export function resumeFields(data: PublicData, now = Date.now()) {
  const current = (r: Repo) => {
    const age = now-Date.parse(r.verifiedAt);
    return isSelected(r) && r.approved && !r.hidden && age >= -300000 && age < TTL;
  };
  const work = showcase.map((item, index) => {
    const repo = data.repos.find(r => r.name===item.name && current(r));
    if (!repo) return null;
    const url = githubUrl + '/' + item.name;
    const sha = repo.headSha;
    const commit = sha && /^[a-f0-9]{40}$/i.test(sha) ? url+'/commit/'+sha : '';
    const [intro,original,tests]=projects[index];
    const changes=featureCopy(repo);
    const updatedCopy=changes[0]?.bullet;
    // Keep the fixed test evidence. Two short changes can fit in the same bullet.
    const [a,b]=changes.slice(0,2).map(c=>c.bullet);
    const combined=a?.startsWith('Added ') && b?.startsWith('Added ') && !/[,.] | and /.test(a+b)
      ? a.slice(0,-1)+' and '+b.slice(6) : [a,b].filter(Boolean).join(' ');
    const detail=updatedCopy ? (combined.length<=122?combined:updatedCopy) : original;
    const bullets=[intro,detail,tests];
    return { item, url, commit, updated: indiaDate(repo.pushedAt,now), bullets };
  }).filter(p=>p!==null);

  const lc = data.leetcode;
  const asOf = lc && indiaDate(lc.checkedAt,now);
  const valid = !!(lc && asOf && lc.username===leetcodeUsername &&
    [lc.total,lc.easy,lc.medium,lc.hard].every(k=>Number.isSafeInteger(k)&&k>=0&&k<=999999)
    && lc.total===lc.easy+lc.medium+lc.hard);
  const progress = valid && lc ? {
    date: asOf!,
    summary: 'Solved ' + lc.total + (lc.total===1 ? ' problem' : ' problems') +
      ' on LeetCode. ' + [lc.easy+' Easy',lc.medium+' Medium',lc.hard+' Hard'].join('   /   '),
  } : null;
  return { work, progress };
}

function colour(hex: number) {
  return rgb((hex >> 16)/255, ((hex>>8)&255)/255, (hex&255)/255);
}
const ink=colour(0x161A20), copy=colour(0x2B3038), slate=colour(0x505963), rust=colour(0xAF361C);
const line=colour(0xD1D4D6),orange=colour(0xEA5027);

export async function buildResume(data: PublicData, now = Date.now()) {
  const {work,progress} = resumeFields(data,now);
  const pdf=await PDFDocument.create({updateMetadata:false});
  pdf.registerFontkit(fontkit);
  pdf.setTitle(profile.name+' | Resume');
  pdf.setAuthor(profile.name);
  pdf.setSubject('Software engineering and applied AI internships');
  pdf.setCreationDate(new Date(now));
  pdf.setModificationDate(new Date(now));
  const [body,strong,display,heavy]=await Promise.all(
    [fonts.body,fonts.strong,fonts.display,fonts.heavy].map(font=>pdf.embedFont(Buffer.from(font,'base64')))
  );
  const W=595.276,H=841.89,L=40,R=W-L;
  const page=pdf.addPage([W,H]);
  function rule(x:number,end:number,y:number,color=line,thickness=.6) {
    page.drawLine({start:{x,y:H-y},end:{x:end,y:H-y},color,thickness});
  }
  function text(x:number,y:number,s:string,font:PDFFont=body,size=11.1,color=copy,
                right=false,href='',underline=false) {
    const width=font.widthOfTextAtSize(s,size);
    if(right)x-=width;
    if (x<L-.5 || x+width>R+.5 || y>H-24) throw Error('Resume layout overflow');
    page.drawText(s,{x,y:H-y,font,size,color});
    if (href) {
      const link=pdf.context.obj({
        Type:PDFName.of('Annot'),Subtype:PDFName.of('Link'),
        Rect:[x-1,H-y-size*.28,x+width+1,H-y+size*.88], Border:[0,0,0],
        A:{Type:PDFName.of('Action'),S:PDFName.of('URI'),URI:PDFString.of(href)},
      });
      page.node.addAnnot(pdf.context.register(link));
      if(underline)rule(x,x+width,y+2,color,.46);
    }
    return x+width;
  }
  function heading(y:number,s:string) {
    const end=text(L,y,s.toUpperCase(),heavy,11,rust);
    rule(end+13,R,y-3.6);
    return y+22;
  }
  function paragraph(y:number,s:string,dx=0,size=11.1,leading=15.1) {
    let row='';
    for(const word of s.split(' ')){
      const next=row?row+' '+word:word;
      if(row && body.widthOfTextAtSize(next,size)>R-L-dx){
        text(L+dx,y,row,body,size);
        y+=leading; row=word;
      }else row=next;
    }
    text(L+dx,y,row,body,size);
    return y+leading;
  }
  const end=text(L,62,profile.name,heavy,32,ink);
  page.drawCircle({x:end+5,y:H-59.4,size:2.95,color:orange});
  text(R,61,profile.location,strong,11.1,slate,true);
  text(L,84,'Computer Science & Engineering Student',display,13.2,ink);
  const links=[
    [profile.linkedin.replace('https://www.','').replace(/\/$/,''),profile.linkedin],
    [githubUrl.replace('https://',''),githubUrl], ['Portfolio',site],
  ];
  const gap=Math.min(26,(R-L-links.reduce((sum,[label])=>sum+strong.widthOfTextAtSize(label,10.15),0))/2);
  let x=L;
  for(const [label,url] of links){
    if (x>L)page.drawCircle({x:x-gap*.5,y:H-99.5,size:1.1,color:slate});
    x=text(x,103,label,strong,10.15,rust,false,url,true)+gap;
  }
  rule(L,R,117,ink,1.15);
  let y=paragraph(137,'I build Python APIs and web applications for online shopping. I’m looking for a software engineering or applied AI internship focused on backend development and model evaluation.',0,11.3,15.7);
  y=heading(y+15,'Education');
  text(L,y,'Bangalore Institute of Technology',display,13.1,ink);
  text(R,y,'Bengaluru, Karnataka',body,10.6,slate,true);
  text(L,y+16,'B.E. in Computer Science and Engineering, second year');
  y+=39;
  text(L,y,'Sainik School Bijapur',display,13.1,ink);
  text(R,y,'Bijapur, Karnataka',body,10.6,slate,true);
  text(L,y+16,'Classes 6 to 12');
  y=heading(y+43,'Technical skills');
  for(const [label,value] of [
    ['Languages','C++, Python, Java, JavaScript'],
    ['Web and backend','HTML, CSS, FastAPI, SQLite, REST APIs'],
    ['Machine learning','scikit-learn, logistic regression, model evaluation'],
    ['Tools','Git, GitHub, VS Code'],
  ]){
    text(L,y,label,strong,11.1,ink);
    text(L+119,y,value);
    y+=17;
  }
  if(work.length)y=heading(y+13,'Projects');
  for(const {item,url,commit,updated,bullets} of work) {
    text(L,y,item.title,display,15,ink,false,site+'/projects/'+item.name);
    if(updated)text(R,y-.25,'Updated '+updated,strong,10.5,slate,true);
    text(L,y+17,item.stack.join(', ')+'   /   '+item.event,strong,10.45,slate);
    let edge=R;
    if(commit){
      text(edge,y+17,'Latest commit',strong,10.4,rust,true,commit,true);
      edge-=strong.widthOfTextAtSize('Latest commit',10.4)+18;
      page.drawCircle({x:edge+9,y:H-y-13.2,size:1,color:slate});
    }
    text(edge,y+17,'GitHub repository',strong,10.4,rust,true,url,true);
    y+=37;
    for(const s of bullets){
      page.drawCircle({x:L+3.1,y:H-y+3.7,size:1.65,color:ink});
      y=paragraph(y,s,14)+4.5;
    }
    y+=9;
  }
  y=heading(y+1,'Problem solving');
  if(progress){
    text(L,y,progress.summary,strong,11.1,ink);
    text(R,y,'As of '+progress.date,strong,10.5,slate,true);
    y+=17;
  }
  paragraph(y,'Used C++ to implement binary tree traversals, reverse linked lists and build a queue using stacks.');
  return pdf.save({useObjectStreams:false, objectsPerTick:Infinity});
}

