export const profile = {
  name: 'Deepak Kankatte',
  location: 'Bengaluru, India',
  education: 'second-year B.E. Computer Science and Engineering student at Bangalore Institute of Technology',
  tools: ['C++', 'Python', 'Java', 'JavaScript', 'HTML', 'CSS', 'Git'],
  interests: ['Problem solving in C++', 'Software engineering', 'Applied AI', 'Hackathons'],
  github: 'kankattedeepak-stack',
  githubId: 243716504,
  linkedin: 'https://www.linkedin.com/in/deepak-kankatte-13701b3ab/',
  leetcode: 'https://leetcode.com/u/12Bn7TnlNV/',
  project: 'LensPilot-AI',
};
export const githubUrl = 'https://github.com/' + profile.github;
export const leetcodeUsername = new URL(profile.leetcode).pathname.split('/').filter(Boolean).at(-1)!;
