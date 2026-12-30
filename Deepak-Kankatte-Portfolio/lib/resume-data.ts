import { practice, load, savedPractice, snapshot } from './store';
import { latestProgress } from './leetcode-data';
import { showcaseData } from './public-data';
import { checkRevisions,currentRevisions,mergeRevisions } from './revisions';

// Re-read permissions after I/O so concurrent Studio changes take precedence.
export async function resumeData(){
  const [progress,revisions]=await Promise.all([
    practice(true).catch(()=>null),
    checkRevisions(load,true).catch(()=>currentRevisions().catch(()=>[]))
  ]);
  try{
    const [{state,version},lc]=await Promise.all([load(),savedPractice().catch(()=>null)]);
    state.repos=mergeRevisions(state.repos,revisions);
    state.leetcode=latestProgress(lc,progress?.snapshot)??undefined;
    return showcaseData(state,version);
  }catch{return snapshot();}
}
