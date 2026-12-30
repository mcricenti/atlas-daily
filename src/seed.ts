import seed from './seed.json'
// Made-up progress for a preview build. ?as=2 opens the third explorer.
const as = new URLSearchParams(location.search).get('as')
if (!localStorage.getItem('scratch-canada3')) {
  localStorage.setItem('scratch-canada3', '1')
  localStorage.setItem('atlas-daily-v1', JSON.stringify(seed))
}
if (as) {
  const s = JSON.parse(localStorage.getItem('atlas-daily-v1')!)
  s.activeExplorerId = s.explorers[Number(as)].id
  localStorage.setItem('atlas-daily-v1', JSON.stringify(s))
}
