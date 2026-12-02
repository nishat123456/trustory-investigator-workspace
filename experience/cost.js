// Transparent processing-cost model. Pure function: every total is derived from cited unit prices and
// labelled assumptions in experience/benchmarks.json. Investigator labour beyond the stated review
// ratio is NOT modelled and must not be read as eliminated.

export function costModel(input, bench) {
  const b = bench.items, a = Object.fromEntries(Object.entries(bench.assumptions).map(([k, v]) => [k, v.value]));
  const audioMin = input.recordings * input.minutes;
  const words = audioMin * a.wordsPerMinute;
  const chars = words * 6; // about five letters plus a space per English word
  const calls = Math.max(1, Math.ceil(chars / a.charsPerCall));
  const inputTokens = words * a.tokensPerWord + calls * a.promptOverhead;
  const outputTokens = calls * a.outputPerCall;
  const model = b[input.model];
  const wage = b[input.wage].value;

  const rate = b[input.rate || 'transcribe'].value; // batch (what TruStory uses) or the synchronous benchmark
  const transcription = audioMin * rate;
  const ocr = input.pages * b.textract.value;
  const inference = inputTokens / 1000 * model.input + outputTokens / 1000 * model.output;
  const gb = audioMin * a.mbPerMinute / 1024;
  const storage = gb * b.s3.storage * (1 / 30) + (input.recordings + input.pages) * b.s3.put + (input.recordings * 2 + input.pages) * b.s3.get;
  const automated = transcription + ocr + inference + storage;
  const reviewHours = audioMin * input.review / 60;
  const review = reviewHours * wage;
  const human = audioMin * b.rev.value;
  const staffHours = audioMin / 60 * input.staffRatio;
  const staff = staffHours * b[input.staffWage].value;

  return {
    audioMin, words, calls, inputTokens, outputTokens, gb, reviewHours,
    staffHours,
    parts: {transcription, ocr, inference, storage, review, human, staff},
    perCase: {staff, human, automated, reviewed: automated + review},
    perMonth: {staff: staff * input.cases, human: human * input.cases, automated: automated * input.cases, reviewed: (automated + review) * input.cases},
    perAudioMinute: {staff: staff / audioMin, human: b.rev.value, automated: automated / audioMin, reviewed: (automated + review) / audioMin},
    wage, model, rate
  };
}

export const defaults = {recordings: 3, minutes: 25, pages: 10, cases: 20, wage: 'wageUSmedian', review: 1.5, model: 'novaLite', staffRatio: 5, staffWage: 'wageSteno', rate: 'transcribe'};
