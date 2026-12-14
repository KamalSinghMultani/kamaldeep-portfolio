// Index order also sets the arrangement of the three objects at each landing.
export const EXHIBIT_NAMES = Object.freeze({
  about: ['Celestial compass', 'Star atlas', 'Phoenix plume'],
  experience: ['Painted tiles', 'Guild windows', 'Tide winch'],
  projects: ['Twin beacons', 'Hive core', 'Register wheel'],
  education: ['Illuminated folio', 'Celestial orrery', 'Solar dial'],
  skills: ['Signal loom', 'Wind engine', 'Clockwork drive'],
  contact: ['Fresnel signal', 'Linked rings', 'Winged dispatch'],
});

export const STATION_NAMES = Object.freeze({
  about: 'Moonrise Quay',
  experience: 'The Lantern Shipyard',
  projects: 'The Tide Forge',
  education: 'Sky Observatory',
  skills: 'The Windworks',
  contact: 'Beacon Tower',
});

const projectDemos = [
  {
    action: 'Simulate directory replication',
    result: 'The towers share a signal across two sites. In the lab, I checked that both domain controllers received the same changes.',
  },
  {
    action: 'Simulate a task update',
    result: 'The update spreads through the hive. HiveMind uses Firebase to share live task updates within a workspace.',
  },
  {
    action: 'Simulate class registration',
    result: 'The wheel tallies a booking. FlexiFit checks registration requests on the server before recording them.',
  },
];

const entry = (subject, caption, notes = [], links = []) => ({ subject, caption, notes, links });

// Short inscriptions refer to the physical object. The facts, technical notes
// and addresses come from the same generated record as the printable résumé.
export function getExhibitRecords(section) {
  const [first, second, third, fourth, fifth] = section.cards;
  const links = section.links;
  switch (section.id) {
    case 'about':
      return [
        entry(section.title, first.subtitle, [], first.links),
        entry(section.eyebrow, section.summary, [], links.filter(link => link.href.startsWith('https:'))),
        entry('Experience carried ashore', first.bullets.join(' · '), [], links.filter(link => !link.href.startsWith('https:'))),
      ];
    case 'experience':
      return [
        entry(first.title, first.summary, [first.subtitle, ...first.bullets], first.links),
        entry(second.title, second.summary, [second.subtitle, ...second.bullets.filter(line => !line.includes('automated'))], second.links),
        entry('Workshop routines', second.bullets.find(line => line.includes('automated')), [second.subtitle]),
      ];
    case 'projects':
      return [first, second, third].map(card => entry(card.title, card.bullets.at(-1),
        [card.subtitle, card.summary, ...card.bullets.slice(0, -1)], [...card.links, ...links]));
    case 'education':
      return [
        entry(first.title, section.summary),
        entry(first.summary, `${section.summary} · ${first.title}`, [], links),
        entry('Academic record', first.subtitle, [section.summary, first.title], links),
      ];
    case 'skills': {
      const inventory = (...cards) => cards.map(card => `${card.title} — ${card.bullets.join(', ')}`);
      return [
        entry('Networks & directory services', [...first.bullets.slice(0, 2), ...third.bullets.slice(0, 3)].join(' · '), inventory(first, third)),
        entry(second.title, ['AWS EC2', 'Azure VMs', 'Hyper-V', 'Docker'].filter(skill => second.bullets.includes(skill)).join(' · '), inventory(second)),
        entry('Automation & development', [...fourth.bullets.slice(0, 3), ...fifth.bullets.slice(2, 5)].join(' · '), inventory(fourth, fifth)),
      ];
    }
    case 'contact': {
      const contactLink = prefix => first.links.filter(link => link.href.startsWith(prefix));
      return [
        entry('Send a message', first.subtitle, [section.summary], contactLink('mailto:')),
        entry('Connect on LinkedIn', section.summary, [first.summary], contactLink('https://www.linkedin.com/')),
        entry('Take a copy', 'Explore the projects on GitHub or carry the résumé ashore.', [], [...contactLink('https://github.com/'), ...links]),
      ];
    }
    default:
      return [];
  }
}

function displayLink(link) {
  const anchor = document.createElement('a');
  anchor.href = link.href;
  anchor.textContent = link.label;
  if (link.href.startsWith('https:')) {
    anchor.target = '_blank';
    anchor.rel = 'noopener';
  } else if (link.href.endsWith('.pdf')) {
    anchor.download = '';
  }
  return anchor;
}

export function createExhibitGuide({ onInspect, onNextStop, onPick, onDemonstrate, onDepart }) {
  const byId = id => document.getElementById(id);
  const panel = byId('resume-panel');
  const notes = byId('exhibit-notes');
  let stationId;
  let records = [];
  let nextStop;
  const dock = panel.querySelector('.exhibit-dock');
  const targets = byId('landmark-targets');
  let index = -1;

  function presentScene(wide) {
    dock.hidden = wide;
    targets.hidden = !wide;
    byId('landmark-intro').hidden = !wide;
    byId('landing-nav').hidden = !wide;
    panel.dataset.view = wide ? 'landmark' : 'detail';
  }

  function showLandmark() {
    index = -1;
    presentScene(true);
    onInspect(stationId,-1);
    byId('landmark-title').focus({preventScroll:true});
  }

  byId('show-landmark').addEventListener('click',showLandmark);
  byId('landmark-leave').addEventListener('click',onDepart);
  byId('next-landmark').addEventListener('click',()=>onNextStop(nextStop));

  function inspect(selected) {
    if (!Number.isInteger(selected) || selected < 0 || selected >= records.length) return;
    const wasWide = index < 0;
    index = selected;
    presentScene(false);
    const record = records[index];
    panel.dataset.exhibit = String(index);
    notes.open = false;
    notes.hidden = !record.notes.length;
    byId('exhibit-demo').hidden = stationId !== 'projects' || !onDemonstrate;
    if (!byId('exhibit-demo').hidden) byId('exhibit-demonstrate').textContent = projectDemos[index].action;
    byId('exhibit-result').textContent = '';
    byId('resume-title').textContent = EXHIBIT_NAMES[stationId][index];
    byId('exhibit-subject').textContent = record.subject;
    byId('resume-summary').textContent = record.caption;
    byId('exhibit-counter').textContent = `${index + 1} / ${records.length}`;
    byId('exhibit-previous').setAttribute('aria-label', `Inspect ${EXHIBIT_NAMES[stationId][(index + records.length - 1) % records.length]}`);
    byId('exhibit-next').setAttribute('aria-label', `Inspect ${EXHIBIT_NAMES[stationId][(index + 1) % records.length]}`);
    byId('resume-content').replaceChildren(...record.notes.map(line => {
      const item = document.createElement('li');
      item.textContent = line;
      return item;
    }));
    byId('resume-links').replaceChildren(...record.links.map(displayLink));
    byId('resume-message').textContent = '';
    byId('exhibit-scroll').scrollTop = 0;
    onInspect(stationId,index);
    if (wasWide) byId('resume-title').focus({preventScroll:true});
  }

  function step(offset) {
    const current = index < 0 && offset < 0 ? 0 : index;
    inspect((current + offset + records.length) % records.length);
  }

  byId('exhibit-previous').addEventListener('click', () => step(-1));
  byId('exhibit-next').addEventListener('click', () => step(1));
  byId('exhibit-world').addEventListener('click', event => onPick?.(event.clientX, event.clientY));
  byId('exhibit-route').addEventListener('click', () => onNextStop?.(nextStop));
  byId('exhibit-demonstrate').addEventListener('click', () => {
    if (stationId !== 'projects' || !panel.open || !onDemonstrate) return;
    if (onDemonstrate(stationId, index) !== false) byId('exhibit-result').textContent = projectDemos[index].result;
  });
  panel.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const focus = document.activeElement;
    step(event.key === 'ArrowRight' ? 1 : -1);
    if (!focus?.isConnected || focus.closest('[hidden]')) byId('exhibit-next').focus();
  });

  return {
    get index() { return index; },
    showLandmark,
    positionTargets(points) {
      if (targets.hidden) return;
      for (let i=0; i<points.length; i++) {
        const button = targets.children[i];
        button.style.left = points[i].x + '%';
        button.style.top = points[i].y + '%';
      }
    },
    inspect,
    prepare(destination, section, nextDestination) {
      stationId = destination.id;
      records = getExhibitRecords(section);
      nextStop = nextDestination;
      panel.dataset.station = stationId;
      byId('resume-eyebrow').textContent = `${STATION_NAMES[stationId]} / ${destination.name}`;
      byId('exhibit-route').hidden = !nextStop;
      if (nextStop) byId('exhibit-route').textContent = `Set course for ${STATION_NAMES[nextStop.id]} ↗`;
      byId('landmark-section').textContent = destination.name;
      byId('landmark-title').textContent = STATION_NAMES[stationId];
      byId('next-landmark').hidden = !nextStop;
      if (nextStop) byId('next-landmark').textContent = 'Route to ' + nextStop.name + ' →';
      targets.replaceChildren(...EXHIBIT_NAMES[stationId].map((name,i)=>{
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'world-target';
        button.setAttribute('aria-label','Explore ' + name);
        const label = document.createElement('span');
        label.textContent = name;
        button.append(label);
        button.addEventListener('click',()=>inspect(i));
        return button;
      }));
      index = -1;
      presentScene(true);
    },
    open() {
      if (!panel.open) panel.showModal();
      onInspect(stationId,-1);
    },
  };
}
