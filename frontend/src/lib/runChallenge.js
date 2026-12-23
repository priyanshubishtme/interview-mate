import { WORKER_SOURCE } from './trialWorker';

// Run each submission inside an opaque origin, away from account and vault data.
export function runChallenge(problem, code, submit) {
  const tests = problem.tests.filter((t) => submit || !t.hidden);
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.sandbox = 'allow-scripts';
    const channel = new MessageChannel();
    function finish(data) {
      clearTimeout(timer);
      channel.port1.close();
      frame.remove();
      resolve(data);
    }
    const timer = setTimeout(
      () => finish({ error: 'Time limit reached. Check your loop conditions.' }),
      3500,
    );
    channel.port1.onmessage = ({ data }) => {
      if (data.error || !Array.isArray(data.results)) {
        finish({ error: String(data.error || 'Could not run the submission.') });
        return;
      }
      finish({
        logs: data.logs.map(String),
        results: tests.map((t, i) => {
          const result = data.results[i];
          return {
            label: t.label,
            pass: result?.pass === true,
            detail:
              result?.error ||
              'Expected ' + JSON.stringify(t.expected) + ' · Received ' + result?.got,
          };
        }),
      });
    };
    frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'">
 <script>
 onmessage=({data,ports})=>{
 const worker=new Worker(URL.createObjectURL(new Blob([data.source],{type:'text/javascript'})));
 worker.onmessage=e=>ports[0].postMessage(e.data);
 worker.onerror=()=>ports[0].postMessage({error:'Unable to run this code.'});
 worker.postMessage(data.input);
 }
 </script>`;
    frame.onload = () =>
      frame.contentWindow.postMessage(
        { source: WORKER_SOURCE, input: { code, fn: problem.fn, tests } },
        '*',
        [channel.port2],
      );
    document.body.append(frame);
  });
}
