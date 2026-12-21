import { ensemble, search } from "./research.mjs";
onmessage = ({ data: d }) => {
  const progress = (p) => postMessage({ progress: p });
  try {
    const result =
      d.task === "front"
        ? search(d.o, d.budget, progress)
        : ensemble(d.o, d.ref, d.seed, 200, progress);
    postMessage({ result });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
