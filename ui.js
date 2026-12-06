import { CONTENT } from './content.js';
import { NAV_NODES, NAV_EDGES } from './navigation.js';

/** HTML interface, accessible portfolio and shared content rendering. */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const external = (url, text, className = '') => url ? `<a class="${className}" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${text} <span aria-hidden="true">↗</span></a>` : '';
const DESTINATIONS = [
  {id:'about',name:'The home cottage',title:'A little about me.',x:-7,z:5.5},
  {id:'skills',name:'Developer workshop',title:'Tools of the trade.',x:-10,z:-2},
  {id:'projects',name:'The project gallery',title:'Things I’ve built.',x:-2,z:-8},
  {id:'experience',name:'The career tower',title:'The journey so far.',x:4,z:-8},
  {id:'education',name:'The knowledge library',title:'Always a student.',x:11,z:-6},
  {id:'lab',name:'The innovation lab',title:'Room to experiment.',x:-10,z:-8},
  {id:'services',name:'The digital marketplace',title:'What can we make?',x:11,z:5},
  {id:'contact',name:'The contact post office',title:'Let’s build something<br><em>worth sharing.</em>',x:1,z:7},
];
const person = CONTENT.person;

function illustration(index = 0) {
  const warm = index % 3 === 1;
  const green = warm ? '#a97052' : '#46634c';
  return `<svg viewBox="0 0 340 200" fill="none" aria-hidden="true"><rect x="30" y="26" width="280" height="151" rx="4" fill="#fbf8f1" stroke="${green}" stroke-opacity=".3"/><path d="M30 47h280" stroke="${green}" stroke-opacity=".2"/><circle cx="43" cy="37" r="2" fill="#bd7959"/><circle cx="51" cy="37" r="2" fill="#ddc68e"/><circle cx="59" cy="37" r="2" fill="#9cad88"/><rect x="43" y="61" width="64" height="102" fill="${green}" fill-opacity=".08"/><rect x="51" y="72" width="38" height="4" rx="2" fill="${green}"/><path d="M51 89h39M51 101h28M51 113h33M51 125h23" stroke="${green}" stroke-opacity=".3" stroke-width="3"/><rect x="120" y="61" width="176" height="39" fill="${green}" fill-opacity=".06"/><text x="132" y="79" font-family="Georgia,serif" font-size="10" fill="${green}">${['A little more possibility.','Made for the everyday.','Good work, beautifully simple.'][index%3]}</text><path d="M132 89h71" stroke="${green}" stroke-opacity=".25" stroke-width="2"/><rect x="120" y="110" width="50" height="53" fill="${green}" fill-opacity=".12"/><rect x="183" y="110" width="50" height="53" fill="${green}" fill-opacity=".08"/><rect x="246" y="110" width="50" height="53" fill="${green}" fill-opacity=".18"/><path d="M133 148v-15h23v15m39-2 12-18 12 18m39-14h26v14h-26z" stroke="${green}" stroke-width="1.4" stroke-linejoin="round"/><path d="M19 185h302" stroke="${green}" stroke-opacity=".2"/></svg>`;
}

function projectCard(project, index, prefix) {
  const image = project.image ? `<img src="${escape(project.image)}" alt="${escape(project.title)} project screenshot" loading="lazy" decoding="async">` : `${illustration(index)}<span class="illustration-label">Illustrative preview</span>`;
  return `<article class="project-card" data-project="${escape(project.id)}" data-category="${escape(project.category)}" data-search="${escape(`${project.title} ${project.description} ${(project.stack || []).join(' ')}`).toLowerCase()}"><div class="project-preview">${image}</div><div class="project-meta">${escape(project.category)} / ${String(index+1).padStart(2,'0')}</div><h3>${escape(project.title)}</h3><p>${escape(project.description)}</p><div class="project-stack">${(project.stack || []).map(item => `<span>${escape(item)}</span>`).join('')}</div><div class="project-actions">${external(project.repo,'View source')}${external(project.demo,'Live demo')}<a href="#${prefix}-case-${escape(project.id)}" data-share-project="${escape(project.id)}" aria-label="Open shareable case study for ${escape(project.title)}">Case study <span aria-hidden="true">↗</span></a></div><details class="case-study" id="${prefix}-case-${escape(project.id)}"><summary>Inside the project</summary>${project.purpose ? `<p>${escape(project.purpose)}</p>` : ''}${(project.features || []).length ? `<ul>${project.features.map(feature => `<li>${escape(feature)}</li>`).join('')}</ul>` : ''}${project.notes ? `<p class="content-note">${escape(project.notes)}</p>` : ''}${!project.repo ? '<p>A public source repository is not available for this project.</p>' : ''}</details></article>`;
}

function projectSection(projects, prefix) {
  const categories = [...new Set(projects.map(project=>project.category).filter(Boolean))];
  return `<div class="project-section"><div class="project-toolbar"><label class="project-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input type="search" data-project-search placeholder="Find a project or technology…" aria-label="Search projects"></label><div class="project-filters" role="group" aria-label="Filter projects by category"><button class="filter-button active" data-filter="all" aria-pressed="true">All work</button>${categories.map(category=>`<button class="filter-button" data-filter="${escape(category)}" aria-pressed="false">${escape(category)}</button>`).join('')}</div></div><div class="project-grid">${projects.map((project,index)=>projectCard(project,index,prefix)).join('')}</div><p class="empty-projects" data-empty hidden>No projects match. Try another word or category.</p><span class="sr-only" data-project-results role="status"></span></div>`;
}

function contactForm(prefix) {
  return `<form class="contact-form" data-contact-form action="mailto:${escape(person.email)}" method="post" enctype="text/plain"><div class="form-row"><label for="${prefix}-name">YOUR NAME<input id="${prefix}-name" name="name" autocomplete="name" required maxlength="120" placeholder="Alex, for example"></label><label for="${prefix}-email">EMAIL ADDRESS<input id="${prefix}-email" name="email" type="email" autocomplete="email" required maxlength="254" placeholder="alex@example.com"></label></div><label for="${prefix}-subject">WHAT’S ON YOUR MIND?<input id="${prefix}-subject" name="subject" required maxlength="200" placeholder="A website, a collaboration, a good idea…"></label><label for="${prefix}-message">YOUR MESSAGE<textarea id="${prefix}-message" name="message" required minlength="10" maxlength="6000" placeholder="Tell me a little about it." rows="4"></textarea></label><label class="honeypot" aria-hidden="true">Leave this empty<input name="_gotcha" tabindex="-1" autocomplete="off"></label><div class="form-submit"><button class="button button-primary" type="submit">${CONTENT.contactEndpoint ? 'Send a little hello' : 'Continue in your email app'} <span aria-hidden="true">↗</span></button><p>${CONTENT.contactEndpoint ? 'Straight to my inbox.<br>I’ll be in touch.' : 'Opens your email app.<br>You send the message there.'}</p></div><p class="form-status" role="status" aria-live="polite" hidden></p></form>`;
}

function sectionBody(id, prefix = 'panel') {
  switch (id) {
    case 'about': return `<p class="lead">${escape(person.bio)}</p><div class="profile">${person.photo ? `<img src="${escape(person.photo)}" alt="Tahashibur Rahman" width="100" height="125" loading="lazy">` : ''}<div><h3>${escape(person.name)}</h3><p>${escape(person.role)}</p><p>${escape(person.location)}</p></div></div><p>I’m drawn to the point where clean design meets working code. A thoughtful interface, a practical application, a small detail that makes someone’s day easier — that’s the kind of work I enjoy.</p><div class="profile-links">${external(person.github,'GitHub','text-link')}${external(person.linkedin,'LinkedIn','text-link')}${person.resume ? `<a class="text-link" href="${escape(person.resume)}" target="_blank" rel="noopener noreferrer">Download résumé ↓</a>` : ''}</div><a class="button button-primary" href="#contact" data-visit="contact">Let’s make something <span aria-hidden="true">↗</span></a>`;
    case 'skills': return `<p class="lead">A practical toolbox, an eye for the details, and always something new to learn.</p><div class="skill-groups">${CONTENT.skills.map(group=>`<div><h3>${escape(group.name)}</h3><div class="skill-tags">${group.items.map((item,index)=>`<span class="skill-tag" tabindex="0"><span aria-hidden="true">${['〈〉','⌘','◈','✳'][index%4]}</span>${escape(item)}</span>`).join('')}</div></div>`).join('')}</div><p class="content-note">Python and machine learning are areas of ongoing learning and exploration.</p>`;
    case 'projects': return `<p class="lead">From storefronts to team workflows, a selection of practical applications and thoughtful web experiences.</p>${projectSection(CONTENT.projects,prefix)}`;
    case 'experience': return `<p class="lead">A path through independent work, web development and technical project management.</p><ol class="timeline">${CONTENT.experience.map(job=>`<li><span>${escape(job.period)}</span><h3>${escape(job.company)}</h3><p>${escape(job.role)}</p>${job.description ? `<p class="timeline-description">${escape(job.description)}</p>` : ''}</li>`).join('')}</ol><p class="content-note">Career dates reflect my existing public portfolio. “Present” is how the role is listed there.</p>`;
    case 'education': return `<p class="lead">A foundation in computer science. A continuing curiosity about what comes next.</p><ol class="timeline">${CONTENT.education.map(school=>`<li><span>${escape(school.period)}</span><h3>${escape(school.school)}</h3><p>${escape(school.degree)}</p></li>`).join('')}</ol><h3>Learning never really stops.</h3><p>I’m continuing to explore Python, software development, backend architecture and creative technology — one useful experiment at a time.</p>`;
    case 'lab': return `<p class="lead">A place for the “what if?” ideas. Games, browser tools, machine learning and small experiments in making things work.</p>${projectSection(CONTENT.experiments,prefix)}<div class="game" data-memory-game><div class="game-heading"><h3>A tiny break from the code.</h3><button class="text-link" data-game-start>Play a memory game ↗</button></div><div class="memory-grid" hidden></div><p data-game-status>Find four matching pairs. Just for the fun of it.</p></div>`;
    case 'services': return `<p class="lead">Have something in mind? Here’s where I can help turn an idea into something people can use.</p><div class="service-list">${CONTENT.services.map((service,index)=>`<article class="service-item"><span class="service-number">${String(index+1).padStart(2,'0')}</span><div><h3>${escape(service.title)}</h3><p>${escape(service.description)}</p></div><a href="#contact" data-visit="contact" aria-label="Ask about ${escape(service.title)}">↗</a></article>`).join('')}</div>`;
    case 'contact': return `<p class="lead">A project, a collaboration, or simply a good conversation. Send a little hello — I’d love to hear what you’re thinking.</p><a class="email-link" href="mailto:${escape(person.email)}">${escape(person.email)} <span aria-hidden="true">↗</span></a><p class="eyebrow">${escape(person.location).toUpperCase()}</p><div class="social-links">${CONTENT.socials.map(social=>external(social.url,escape(social.label))).join('')}</div>${contactForm(prefix)}`;
    default: return '';
  }
}

/** Also used to keep the no-JavaScript HTML snapshot synchronized with CONTENT. */
export function renderStandardContent() {
  return `<section class="standard-hero"><p class="eyebrow">DHAKA, BANGLADESH · WEB DEVELOPMENT & DIGITAL EXPERIENCES</p><h1>Thoughtful code.<br><em>Useful experiences.</em></h1><p>I’m ${escape(person.name)}. ${escape(person.bio)}</p><a class="button button-primary" href="mailto:${escape(person.email)}">Let’s build something <span aria-hidden="true">↗</span></a><button class="text-link" data-world>Explore the 3D village →</button></section>${DESTINATIONS.map((destination,index)=>`<section class="standard-section" id="${destination.id}"><p class="eyebrow">${String(index+1).padStart(2,'0')} / ${destination.name.toUpperCase()}</p><h2>${destination.title}</h2><div class="section-body">${sectionBody(destination.id,`standard-${destination.id}`)}</div></section>`).join('')}<footer class="standard-footer"><span class="footer-wordmark">Stay curious.</span><p>© 2026 Tahashibur Rahman <span>Made with care, in Dhaka.</span></p></footer>`;
}

export class UI {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.ready = false;
    this.standard = true;
    this.night = false;
    this.sound = false;
    this.current = 'about';
    this.returnFocus = null;
    this.toastTimer = null;
    this.hashPending = location.hash;
    this.dialog = $('#portfolio-panel');
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.modePreference = this.reducedMotion || this.hashPending === '#portfolio' ? true : null;
    this.renderStandard();
    this.createMap();
    this.bind();
    document.body.classList.add('ui-ready');
    this.setExploring(false);
    $('#loader').hidden = false;
    // Content is visible by default, including when an import or WebGL fails.
    if (this.reducedMotion || location.hash === '#portfolio') this.setMode(true, false);
  }

  call(name, ...args) { return this.callbacks[name]?.(...args); }

  renderStandard() {
    const content = $('#standard-content');
    content.innerHTML = renderStandardContent();
    this.standardObserver?.disconnect();
    if (!('IntersectionObserver' in window)) return;
    this.standardObserver = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting);
      if (!visible.length) return;
      const center = window.innerHeight * 0.4;
      const current = visible.sort((a, b) => Math.abs(a.boundingClientRect.top - center) - Math.abs(b.boundingClientRect.top - center))[0].target;
      this.setStandardNavActive(current.classList.contains('standard-hero') ? 'explore' : current.id);
    }, { rootMargin: '-40% 0px -50% 0px' });
    $$('.standard-hero,.standard-section', content).forEach(section => this.standardObserver.observe(section));
  }

  setStandardNavActive(id) {
    $$('.main-nav a').forEach(link => {
      const active = id === 'explore' ? link.hasAttribute('data-explore') : link.dataset.visit === id;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  bind() {
    document.addEventListener('click', event => {
      const visit = event.target.closest('[data-visit]');
      const standard = event.target.closest('[data-standard]');
      const explore = event.target.closest('[data-explore],[data-world]');
      const share = event.target.closest('[data-share-project]');
      if (visit) {
        event.preventDefault();
        this.hideMenu();
        const id = visit.dataset.visit;
        if (this.standard || !this.ready) this.scrollStandard(id);
        else this.visit(id);
      } else if (standard) {
        event.preventDefault();
        this.setMode(true);
      } else if (explore) {
        event.preventDefault();
        this.hideMenu();
        if (this.ready) {
          this.setMode(false);
          this.closePanel();
          this.setExploring(false);
          this.call('onReset');
        } else this.scrollStandard('standard-content');
      } else if (share) {
        event.preventDefault();
        this.openProject(share.dataset.shareProject);
      }
      const filter = event.target.closest('[data-filter]');
      if (filter) {
        const section = filter.closest('.project-section');
        $$('[data-filter]',section).forEach(button => { const active=button===filter;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active)); });
        this.filterProjects(section);
      }
      const game = event.target.closest('[data-game-start]');
      if (game) this.startGame(game.closest('[data-memory-game]'));
    });
    document.addEventListener('input', event => { if (event.target.matches('[data-project-search]')) this.filterProjects(event.target.closest('.project-section')); });
    document.addEventListener('submit', event => { if (event.target.matches('[data-contact-form]')) this.submitContact(event); });
    document.addEventListener('error', event => {
      const image=event.target;
      if(!(image instanceof HTMLImageElement))return;
      const preview=image.closest('.project-preview');
      if(preview)preview.innerHTML=`${illustration(0)}<span class="illustration-label">Illustrative preview</span>`;
      else{image.hidden=true;image.closest('.profile')?.classList.add('without-image');}
    },true);
    $('#explore-button').addEventListener('click',()=>this.explore());
    $('#welcome-back').addEventListener('click',()=>{this.setExploring(false);this.call('onReset');$('#explore-button').focus({preventScroll:true});});
    $('#night-toggle').addEventListener('click',()=>{this.setNight(!this.night);this.call('onNight',this.night);});
    $('#sound-toggle').addEventListener('click',()=>{
      this.sound=!this.sound;
      $('#sound-toggle').setAttribute('aria-pressed',String(this.sound));
      $('#sound-toggle').setAttribute('aria-label',this.sound?'Mute village sounds':'Turn on village sounds');
      $('#sound-toggle').innerHTML=this.sound?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m11 5-5 4H3v6h3l5 4V5Zm5 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m11 5-5 4H3v6h3l5 4V5Zm5 4 5 6m0-6-5 6"/></svg>';
      this.call('onSound',this.sound);
    });
    $('#fullscreen-toggle').addEventListener('click',()=>this.call('onFullscreen'));
    document.addEventListener('fullscreenchange',()=>$('#fullscreen-toggle').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'));
    $('#menu-toggle').addEventListener('click',()=>{const open=$('#main-navigation').classList.toggle('open');$('#menu-toggle').setAttribute('aria-expanded',String(open));$('#menu-toggle').setAttribute('aria-label',open?'Close navigation':'Open navigation');});
    $('#reset-camera').addEventListener('click',()=>this.call('onReset'));
    $('#skip-walk').addEventListener('click',()=>this.call('onSkip'));
    $('#map-toggle').addEventListener('click',()=>this.toggleMap());
    $('#map-close').addEventListener('click',()=>this.toggleMap(false));
    $('#panel-close').addEventListener('click',()=>this.closePanel());
    $('#panel-previous').addEventListener('click',()=>this.movePanel(-1));
    $('#panel-next').addEventListener('click',()=>this.movePanel(1));
    this.dialog.addEventListener('cancel',event=>{event.preventDefault();this.closePanel();});
    this.dialog.addEventListener('click',event=>{if(event.target===this.dialog){const rect=this.dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)this.closePanel();}});
    $('#retry-load').addEventListener('click',()=>location.reload());
    $('.skip-link').addEventListener('click',()=>{this.setMode(true);requestAnimationFrame(()=>$('#standard-content').focus());});
    document.addEventListener('keydown',event=>{if(event.key==='Escape')this.hideMenu();});
    window.addEventListener('hashchange',()=>this.handleHash());
  }

  hideMenu(){ $('#main-navigation').classList.remove('open');$('#menu-toggle').setAttribute('aria-expanded','false');$('#menu-toggle').setAttribute('aria-label','Open navigation'); }

  setExploring(exploring) {
    const intro=$('#intro'), directory=$('.destination-directory');
    const introHadFocus=intro.contains(document.activeElement);
    document.body.classList.toggle('exploring',exploring);
    intro.inert=exploring;
    intro.setAttribute('aria-hidden',String(exploring));
    directory.inert=!exploring;
    directory.setAttribute('aria-hidden',String(!exploring));
    $('#welcome-back').hidden=!exploring;
    if(exploring&&introHadFocus)$('#welcome-back').focus({preventScroll:true});
  }

  explore(){this.setExploring(true);this.call('onReset');this.notice('Pick a building or open the village map to begin.');}

  visit(id) {
    if(!DESTINATIONS.some(destination=>destination.id===id))return;
    this.lastTrigger=document.activeElement;
    this.closePanel(false);
    this.setExploring(true);
    this.call('onVisit',id);
  }

  setReady() {
    this.ready = true;
    document.body.classList.add('world-ready');
    const preferStandard = this.modePreference ?? (this.reducedMotion || location.hash === '#portfolio');
    this.setMode(preferStandard,false);
    $('#loading-bar').style.width='100%';
    $('#loading-percent').textContent='100%';
    $('#loader').classList.add('leaving');
    setTimeout(()=>{$('#loader').hidden=true;},300);
    if(this.hashPending && !['#explore','#portfolio'].includes(this.hashPending))this.handleHash();
    this.hashPending='';
  }

  setProgress(loaded,total) {
    const percentage=total>0?Math.min(100,Math.round(loaded/total*100)):0;
    $('#loading-bar').style.width=`${percentage}%`;
    $('#loading-percent').textContent=`${percentage}%`;
    $('#loader').style.setProperty('--load-progress',String(percentage/100));
    $('#loading-message').textContent=total>0?`${loaded} of ${total} resources ready`:'Preparing the village';
  }

  setError(message='The 3D village couldn’t start on this device.') {
    $('#loader').hidden=false;
    $('#loader').classList.remove('leaving');
    $('#loader h2').textContent='A little detour.';
    $('#loading-message').textContent=message;
    $('#loader-actions').hidden=false;
    $('.loading-track').hidden=true;
    $('#loading-percent').hidden=true;
    this.standard=true;
    document.body.classList.add('standard-mode');
  }

  setMode(standard,updateHash=true) {
    if(updateHash)this.modePreference=standard;
    this.standard=standard;
    document.body.classList.toggle('standard-mode',standard);
    this.setStandardNavActive('explore');
    if(standard) {
      this.closePanel(false);
      $('#loader').hidden=true;
      $('#journey').hidden=true;
      if(updateHash)history.replaceState(null,'','#portfolio');
      window.scrollTo({top:0,behavior:'instant'});
    }else if(updateHash)history.replaceState(null,'','#explore');
    this.call('onMode',standard);
  }

  scrollStandard(id) {
    if(!this.standard)this.setMode(true,false);
    history.replaceState(null,'',`#${id==='standard-content'?'portfolio':id}`);
    const element=document.getElementById(id);
    element?.scrollIntoView({behavior:this.reducedMotion?'instant':'smooth'});
  }

  handleHash() {
    let hash;
    try { hash=decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if(hash==='portfolio'){this.setMode(true,false);return;}
    if(hash==='explore'||hash===''){if(this.ready)this.setMode(false,false);this.closePanel(false);return;}
    if(hash.startsWith('project/')){this.openProject(hash.slice(8),false);return;}
    if(DESTINATIONS.some(destination=>destination.id===hash)){
      if(this.standard)this.scrollStandard(hash);
      else this.openPanel(hash,false);
    }
  }

  setJourney(id,walking) {
    const destination=DESTINATIONS.find(destination=>destination.id===id);
    if(walking&&!this.lastTrigger)this.lastTrigger=document.activeElement;
    $('#journey').hidden=!walking;
    if(destination)$('#journey-text').textContent=`On my way to ${destination.name.toLowerCase()}…`;
    $$('[data-visit]').forEach(link=>link.classList.toggle('active',link.dataset.visit===id));
  }

  openPanel(id,updateHash=true) {
    const destination=DESTINATIONS.find(destination=>destination.id===id);
    if(!destination)return;
    this.current=id;
    $('#journey').hidden=true;
    $('#panel-location').textContent=destination.name.toUpperCase();
    $('#panel-number').textContent=`${String(DESTINATIONS.indexOf(destination)+1).padStart(2,'0')} / 08`;
    $('#panel-content').innerHTML=`<h2 id="panel-title">${destination.title}</h2>${sectionBody(id,`panel-${id}`)}`;
    $('#panel-content').scrollTop=0;
    if(!this.dialog.open){this.returnFocus=this.lastTrigger?.isConnected?this.lastTrigger:document.activeElement;this.lastTrigger=null;this.dialog.showModal();}
    $('#panel-close').focus({preventScroll:true});
    if(updateHash)history.replaceState(null,'',`#${id}`);
    $$('[data-visit]').forEach(link=>link.classList.toggle('active',link.dataset.visit===id));
  }

  closePanel(updateHash=true) {
    if(this.dialog.open){this.dialog.close();if(this.returnFocus?.isConnected)this.returnFocus.focus({preventScroll:true});}
    if(updateHash&&!this.standard)history.replaceState(null,'','#explore');
  }

  movePanel(direction){const index=DESTINATIONS.findIndex(destination=>destination.id===this.current);const next=DESTINATIONS[(index+direction+DESTINATIONS.length)%DESTINATIONS.length];this.openPanel(next.id);}

  openProject(id,updateHash=true) {
    const lab=CONTENT.experiments.some(project=>project.id===id);
    const exists=lab||CONTENT.projects.some(project=>project.id===id);
    if(!exists)return;
    const destination=lab?'lab':'projects';
    let card;
    if(this.standard){this.scrollStandard(destination);card=$(`[data-project="${CSS.escape(id)}"]`,$('#standard-content'));}
    else{this.openPanel(destination,false);card=$(`[data-project="${CSS.escape(id)}"]`,$('#panel-content'));}
    if(card){card.hidden=false;$('.case-study',card).open=true;requestAnimationFrame(()=>card.scrollIntoView({block:'start',behavior:this.reducedMotion?'instant':'smooth'}));}
    if(updateHash)history.replaceState(null,'',`#project/${id}`);
  }

  filterProjects(section) {
    const query=$('[data-project-search]',section).value.trim().toLowerCase();
    const category=$('[data-filter].active',section)?.dataset.filter||'all';
    let count=0;
    $$('[data-project]',section).forEach(card=>{const show=(category==='all'||card.dataset.category===category)&&card.dataset.search.includes(query);card.hidden=!show;if(show)count++;});
    $('[data-empty]',section).hidden=count>0;
    $('[data-project-results]',section).textContent=`${count} project${count===1?'':'s'} found`;
  }

  setNight(night) {
    this.night=night;
    document.body.classList.toggle('night',night);
    $('#night-toggle').setAttribute('aria-pressed',String(night));
    $('#night-toggle').setAttribute('aria-label',night?'Switch to day':'Switch to night');
    $('#night-toggle').innerHTML=night?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 13.2A8.5 8.5 0 0 1 10.8 3.5a8.5 8.5 0 1 0 9.7 9.7Z"/></svg>';
  }

  toggleMap(force) {const open=force??$('#mini-map').hidden;$('#mini-map').hidden=!open;$('#map-toggle').setAttribute('aria-expanded',String(open));this.call('onMap',open);}

  createMap() {
    const namespace='http://www.w3.org/2000/svg';
    const roads=NAV_EDGES.map(([a,b])=>`M${NAV_NODES[a].join(' ')}L${NAV_NODES[b].join(' ')}`).join('');
    const river=Array.from({length:54},(_,index)=>{const z=-12.8+index*(26.1/53);return `${index?'L':'M'}${7.15+Math.sin(z*.28)*.55} ${z}`;}).join('');
    $('#map-regions').innerHTML='<path class="map-ridge" d="M-23 -17  -19 -21 -15 -18 -11 -22 -6 -18 -2 -21 3 -17 8 -22 13 -18 17 -20 23 -16 23 -11 -23 -11Z"/><path class="map-island" d="M-15 -12C-7 -14 8 -13 14 -11c3 3 3 18 0 22-4 3-22 3-28 0-3-3-4-18-1-23z"/><ellipse class="map-woodland" cx="-14.4" cy="-3.2" rx="3.1" ry="4.3"/><ellipse class="map-meadow" cx="-12.2" cy="8.7" rx="2.8" ry="2"/><ellipse class="map-river-garden" cx="13.2" cy="-7.7" rx="2.8" ry="3.4"/><text class="map-region-label" x="0" y="-19.3" text-anchor="middle">PINE RIDGE</text><text class="map-region-label" x="-14.2" y="-3" text-anchor="middle">WOODLAND</text><text class="map-region-label" x="-12" y="8.8" text-anchor="middle">MEADOW</text><text class="map-region-label" x="13.2" y="-7.5" text-anchor="middle">RIVER GARDEN</text>';
    $('#map-paths').innerHTML=`<path class="map-water" d="${river}"/><path class="map-path" d="${roads}"/>`;
    DESTINATIONS.forEach((destination,index)=>{
      const group=document.createElementNS(namespace,'g');
      const circle=document.createElementNS(namespace,'circle');
      circle.setAttribute('cx',String(destination.x));circle.setAttribute('cy',String(destination.z));circle.setAttribute('r','1.3');circle.setAttribute('tabindex','0');circle.setAttribute('role','button');circle.setAttribute('aria-label',`Visit ${destination.name}`);circle.setAttribute('class','map-building');circle.dataset.destination=destination.id;
      const title=document.createElementNS(namespace,'title');title.textContent=destination.name;circle.appendChild(title);
      circle.addEventListener('click',()=>this.visit(destination.id));circle.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();this.visit(destination.id);}});
      const label=document.createElementNS(namespace,'text');label.setAttribute('x',String(destination.x));label.setAttribute('y',String(destination.z+.35));label.setAttribute('text-anchor','middle');label.setAttribute('class','map-building-label');label.textContent=String(index+1).padStart(2,'0');
      group.append(circle,label);$('#map-buildings').append(group);
    });
  }

  updateMap({position,route=[],selected}={}) {
    if(position){$('#map-character').setAttribute('cx',String(position.x));$('#map-character').setAttribute('cy',String(position.z));}
    const remainingRoute=position&&route.length?[position,...route]:route;
    $('#map-route').setAttribute('points',remainingRoute.map(point=>`${point.x},${point.z}`).join(' '));
    $$('.map-building').forEach(building=>building.classList.toggle('active',building.dataset.destination===selected));
  }

  notice(message) {clearTimeout(this.toastTimer);$('#toast').textContent=message;$('#toast').hidden=false;this.toastTimer=setTimeout(()=>{$('#toast').hidden=true;},4200);}

  async submitContact(event) {
    event.preventDefault();
    const form=event.target;
    if(form.dataset.submitting==='true')return;
    if(!form.reportValidity())return;
    const data=new FormData(form);
    if(data.get('_gotcha'))return;
    const button=$('[type="submit"]',form),status=$('.form-status',form);
    status.hidden=false;status.className='form-status';
    if(!CONTENT.contactEndpoint){
      const subject=encodeURIComponent(String(data.get('subject')));
      const body=encodeURIComponent(`From: ${data.get('name')} <${data.get('email')}>\n\n${data.get('message')}`);
      location.href=`mailto:${person.email}?subject=${subject}&body=${body}`;
      status.textContent='Your email app will open with this message. Please send it there.';
      return;
    }
    form.dataset.submitting='true';button.disabled=true;const label=button.innerHTML;button.textContent='Sending your hello…';status.textContent='';
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch(CONTENT.contactEndpoint,{method:'POST',body:data,headers:{Accept:'application/json'},signal:controller.signal});
      const result=await response.json().catch(()=>null);
      if(!response.ok||!result?.ok)throw new Error('The message could not be delivered.');
      status.classList.add('success');status.textContent='Your message has been sent. Thank you for saying hello!';form.reset();
    }catch{
      status.classList.add('error');status.textContent='Your message wasn’t sent. Please try again, or email me directly at '+person.email+'.';
    }finally{clearTimeout(timeout);delete form.dataset.submitting;button.disabled=false;button.innerHTML=label;}
  }

  startGame(game) {
    const symbols=['〈〉','⌘','✳','◈'];const values=[...symbols,...symbols].sort(()=>Math.random()-.5);
    const grid=$('.memory-grid',game);grid.hidden=false;grid.innerHTML='';
    let first=null,locked=false,moves=0,pairs=0;
    $('[data-game-status]',game).textContent='Find four matching pairs.';
    $('[data-game-start]',game).textContent='Start again ↻';
    values.forEach((value,index)=>{
      const button=document.createElement('button');button.className='memory-card';button.textContent='?';button.setAttribute('aria-label',`Reveal card ${index+1}`);grid.append(button);
      button.addEventListener('click',()=>{
        if(locked||button.classList.contains('revealed')||button.classList.contains('matched'))return;
        button.textContent=value;button.classList.add('revealed');button.setAttribute('aria-label',`Card ${index+1}: ${value}`);
        if(!first){first={button,value};return;}
        moves++;
        if(first.value===value){button.classList.add('matched');first.button.classList.add('matched');pairs++;first=null;$('[data-game-status]',game).textContent=pairs===4?`All found in ${moves} turns. A little curiosity pays off.`:`${pairs} of 4 pairs found · ${moves} turns`;}
        else{locked=true;const previous=first.button;first=null;setTimeout(()=>{[button,previous].forEach(card=>{card.classList.remove('revealed');card.textContent='?';card.setAttribute('aria-label','Reveal card');});locked=false;},700);}
      });
    });
  }
}
