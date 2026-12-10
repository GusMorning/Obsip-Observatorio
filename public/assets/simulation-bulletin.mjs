const caseAlerts = {
  link: 'Suben la latencia y la pérdida',
  power: 'La tensión empieza a caer',
  temperature: 'Sube la temperatura del equipo',
  flapping: 'La comunicación pierde estabilidad',
};

export function bulletinFor(event, sample) {
  if (!event) return {
    phase: 'quiet', headline: 'Sin incidentes en este momento',
    copy: 'El mapa muestra el acceso a internet del año seleccionado.',
  };
  if (sample.minute >= 6) return {
    phase: 'recovered', headline: 'Enlace principal restablecido',
    copy: 'Las mediciones vuelven a llegar por el enlace principal. El canal alterno queda en espera.',
  };
  if (sample.minute < -4) return {
    phase: 'watch', headline: 'El nodo sigue reportando',
    copy: 'Estamos antes del corte. Observa cómo cambian las lecturas en los siguientes minutos.',
  };
  if (sample.minute < 0) return {
    phase: 'warning', headline: caseAlerts[event.type], copy: event.before,
  };
  if (event.type === 'flapping') return {
    phase: 'intermittent', headline: 'La señal cae y vuelve',
    copy: 'Cada vez que cae el enlace principal, el alterno toma el relevo. Los saltos se ven en los indicadores.',
  };
  if (sample.route === 'none') return {
    phase: 'outage', headline: 'Perdimos contacto con el nodo',
    copy: 'Ambos canales dejaron de reportar. La línea de tiempo muestra el hueco hasta la próxima lectura.',
  };
  return {
    phase: 'reroute', headline: 'El canal alterno toma el relevo',
    copy: event.type === 'power' ? 'El nodo perdió alimentación comercial. Por ahora, la telemetría todavía llega por el alterno.' :
      'El nodo dejó de responder por el enlace principal. El alterno permite seguir viendo tensión y temperatura.',
  };
}

export function bindBulletin(root) {
  const story = root.querySelector('#sim-bulletin-story');
  const location = root.querySelector('#sim-bulletin-location');
  const headline = root.querySelector('#sim-bulletin-headline');
  const copy = root.querySelector('#sim-bulletin-copy');
  const voice = root.querySelector('#sim-voice');
  const speech = window.SpeechSynthesisUtterance && window.speechSynthesis;
  let currentKey = '';
  let speakingEnabled = false;

  function speak() {
    if (!speakingEnabled || !headline.textContent) return;
    speech.cancel();
    const phrase = new SpeechSynthesisUtterance(headline.textContent + '.');
    phrase.lang = 'es-PE';
    phrase.rate = 1.1;
    const voices = speech.getVoices();
    const spanish = voices.find(item => item.lang.toLowerCase() === 'es-pe') ??
      voices.find(item => item.lang.toLowerCase().startsWith('es'));
    if (spanish) phrase.voice = spanish;
    speech.speak(phrase);
  }

  if (speech) {
    voice.hidden = false;
    voice.addEventListener('click', () => {
      speakingEnabled = !speakingEnabled;
      voice.setAttribute('aria-pressed', String(speakingEnabled));
      if (speakingEnabled) speak();
      else speech.cancel();
    });
  }

  return {
    report(region, year, event, sample, { announce, animate }) {
      const bulletin = bulletinFor(event, sample);
      const key = region + year + bulletin.phase;
      if (key === currentKey) return false;
      currentKey = key;
      root.dataset.phase = bulletin.phase;
      location.textContent = region + ' · ' + year + ' · Simulación';
      headline.textContent = bulletin.headline;
      copy.textContent = bulletin.copy;
      if (animate) {
        story.getAnimations().forEach(animation => animation.cancel());
        story.animate([{ opacity: .22, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
          { duration: 350, easing: 'cubic-bezier(.17,.76,.35,1)' });
      }
      if (announce && ['outage', 'intermittent', 'reroute', 'recovered'].includes(bulletin.phase)) speak();
      return true;
    },
    stop() { if (speakingEnabled) speech.cancel(); },
    reset() {
      currentKey = '';
      this.stop();
      speakingEnabled = false;
      voice.setAttribute('aria-pressed', 'false');
    },
  };
}
