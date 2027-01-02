// Short synthesized interface effects only. A silent run needs no audio context.
let engine;
export function sound(event,on){
  if(!on||!window.AudioContext)return;
  try{
    engine??=new AudioContext();
    if(engine.state==='suspended')engine.resume().catch(()=>{});
    const t=engine.currentTime, gain=engine.createGain(), wave=engine.createOscillator();
    const [a,b,d,w]=({
      'answer':[1050,898,.26,'sine'],'balance':[215,75,.22,'square'],
      'side:heat':[435,1050,.085,'sine'],'knock':[302,58,.12,'triangle'],
      'move':[235,62,.13,'sawtooth'],'switch':[406,860,.13,'triangle'],
      'catch':[940,136,.20,'sine'],'battle':[160,392,.2,'triangle'],
      'visit':[96,53,.09,'triangle'],'side:knock':[240,60,.14,'triangle']
    })[event]||[672,491,.046,'sine'];
    wave.type=w;
    wave.frequency.setValueAtTime(a,t);wave.frequency.exponentialRampToValueAtTime(b,t+d);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.047,t+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,t+d);
    wave.connect(gain);gain.connect(engine.destination);wave.start(t);wave.stop(t+d+.02);
  }catch{ /* Controls stay usable when mobile audio is unavailable. */ }
}
