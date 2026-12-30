// Throwaway test data for a preview build; this branch is never merged.
import seed from './seed.json'
if (!localStorage.getItem('atlas-daily-v1')) localStorage.setItem('atlas-daily-v1', JSON.stringify(seed))
