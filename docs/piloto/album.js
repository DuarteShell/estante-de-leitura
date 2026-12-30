const main = document.querySelector('main')
const sample = document.querySelector('#sample')
const dialog = document.querySelector('dialog')
const mobile = matchMedia('(max-width:760px)')
const stamps = collections.flatMap(c => c.stamps)
const byId = new Map(stamps.map(row=>[row[0],row]))
let group = 0
const pilot = ['20','27','59','38','02','01']
const number = n => String(n).padStart(2,'0')
function read(key) {
  try { return localStorage.getItem('piloto.'+key) } catch { return null }
}
function save(key,value) {
  try { localStorage.setItem('piloto.'+key,value) }
  catch { document.querySelector('header a').textContent = 'Prévia sem salvamento · Voltar' }
}
let color = colors.find(([name]) => name === read('capa')) || colors[0]
let page = 'cover'
const earned = id => sample.value === 'full' || (sample.value === 'pilot' && pilot.includes(id))
const total = list => list.filter(([id]) => earned(id)).length
const secret = id => Number(id) >= 73 && Number(id) <= 80 && !earned(id)

function tile(id) {
  const [,,,illustration] = byId.get(id)
  const image = earned(id)
    ? '<img alt="'+illustration+'" src="../../public/passaporte/'+id+'.webp">'
    : '<span class="blank '+(secret(id)?'secret':'')+'">'+(secret(id)?'?':id)+'</span>'
  return '<span class="art">'+image+'</span>'
}
function recent() {
  const ids = sample.value === 'full' ? ['96','95','94'] : pilot.filter(earned).slice(0,3)
  if (!ids.length) return '<p>Seu primeiro selo pode começar com uma frase que você queira guardar.</p>'
  return '<div class="recent">'+ids.map(id=>'<button data-id="'+id+'" aria-label="'+byId.get(id)[1]+'">'+tile(id)+'</button>').join('')+'</div>'
}
function detail(id) {
  const [,name,rule,,phrase] = byId.get(id)
  const state = earned(id) ? 'Conquistado' : 'A descobrir'
  document.querySelector('#info').innerHTML = tile(id)+'<small>Nº '+id+' · '+state+'</small><h2>'+
    (secret(id)?'Selo secreto':name)+'</h2><p>'+(secret(id)?'Uma surpresa para descobrir durante suas leituras.':rule)+'</p>'+
    (earned(id)?'<p>'+phrase+'</p><small>14 de março de 2026 · Data ilustrativa</small>':'')
  dialog.showModal()
}
function choose(index) {
  color = colors[index]
  document.documentElement.style.setProperty('--binding',color[1])
  document.querySelector('#book').innerHTML = coverArt(color[1])
  document.querySelectorAll('[data-color]').forEach((button,i)=>{
    button.setAttribute('aria-pressed',i===index)
    button.querySelector('.dot').textContent = i===index?'✓':''
  })
}
function start() {
  const last = Number(read('colecao'))
  main.innerHTML = '<div class="start"><div id="book"></div><div><small>Estante de Leitura</small>'+
    '<h1>Minha <i>capa</i></h1><p>Escolha uma cor para o seu passaporte. Você pode trocar quando quiser.</p>'+
    '<div class="colors" role="group" aria-label="Cor da capa">'+colors.map(([name,tone],i)=>
    '<button data-color="'+i+'" style="--tone:'+tone+'"><span class="dot" aria-hidden="true"></span>'+name+'</button>').join('')+
    '</div><div class="actions"><button class="primary" data-page="profile">Abrir passaporte →</button>'+
    (collections[last-1]?'<button data-page="'+last+'">Continuar na coleção '+number(last)+'</button>':'')+
    '</div>'+recent()+'</div></div>'
  choose(colors.indexOf(color))
}
function identity() {
  return '<article class="page identity"><small>Identificação</small><img src="../../public/passaporte/gato.svg" alt="">'+
    '<h2>Shelle</h2><p>@shelle · Na estante desde 2026</p><strong>'+total(stamps)+' de '+stamps.length+' selos</strong>'+
    '<progress aria-label="Selos conquistados" max="'+stamps.length+'" value="'+total(stamps)+'"></progress>'+
    '<small>Últimas conquistas</small>'+recent()+'<button class="primary" data-page="1">Ver primeira coleção →</button></article>'
}
function indexPage() {
  return '<article class="page"><small>Índice</small><h2>Coleções</h2>'+collections.map((c,i)=>
    '<button class="entry" data-page="'+(i+1)+'"><small>'+number(i+1)+'</small><span>'+c.title+'</span><em>'+total(c.stamps)+' / '+c.stamps.length+' selos</em></button>').join('')+'</article>'
}
function collection(n) {
  const c = collections[n-1]
  const heading = '<small>Coleção '+number(n)+' · '+total(c.stamps)+' de '+c.stamps.length+' selos</small><h2>'+c.title+'</h2>'
  const phrase = '<p>'+c.phrase+'</p>'
  function sheet(title, items) {
    return '<article class="page collection"><div>'+title+'</div><div class="slots">'+
      items.map(([id,name])=>'<button data-id="'+id+'">'+tile(id)+
        '<span>'+(secret(id)?'Selo secreto':name)+'</span></button>').join('')+'</div></article>'
  }
  if (mobile.matches && c.groups) {
    const tabs = '<div class="themes" role="group" aria-label="Tema">'+c.groups.map((label,i)=>
      '<button data-group="'+i+'" aria-pressed="'+(group===i)+'">'+label+'</button>').join('')+'</div>'
    return sheet(heading+tabs,c.stamps.slice(group*4,group*4+4))
  }
  if (mobile.matches) return sheet(heading+phrase,c.stamps)
  return sheet(heading,c.stamps.slice(0,4))+sheet(phrase,c.stamps.slice(4))
}
function render() {
  if (page === 'cover') return start()
  const n = Number(page)
  const front = mobile.matches ? (page==='profile'?identity():indexPage()) : identity()+indexPage()
  main.innerHTML = '<nav><button data-page="cover">‹ Capa</button>'+
    (n || page==='profile' && mobile.matches?'<button data-page="index">Índice</button>':'')+
    (mobile.matches && (n || page==='index')?'<button data-page="profile">Identificação</button>':'')+
    '</nav><div class="spread">'+(n?collection(n):front)+'</div>'+
    (n?'<nav><button data-page="'+(n>1?n-1:'index')+'">← Anterior</button><small>'+number(n)+
    ' / '+collections.length+'</small><button data-page="'+(n<collections.length?n+1:'index')+'">'+
    (n<collections.length?'Próxima →':'Índice →')+'</button></nav>':'')
}
main.onclick = e => {
  const button = e.target.closest('button')
  if (!button) return
  const data = button.dataset
  if (data.color !== undefined) {
    choose(Number(data.color))
    save('capa',color[0])
  } else if (data.id) detail(data.id)
  else if (data.group !== undefined) {
    group=Number(data.group)
    render()
    main.querySelector('[data-group="'+group+'"]').focus()
  }
  else if (data.page) {
    group=0
    page = data.page
    if (Number(page)) save('colecao',page)
    render()
    main.focus({preventScroll:true})
    window.scrollTo(0,0)
  }
}
sample.onchange = render
mobile.addEventListener('change',render)
render()
dialog.onclose = () => document.querySelector('#info').replaceChildren()
let touch
main.addEventListener('touchstart', e => {
  touch = e.touches.length === 1 ? e.touches[0] : null
}, {passive:true})
main.addEventListener('touchend', e => {
  if (!touch || !mobile.matches || !Number(page)) return
  const dx = e.changedTouches[0].clientX - touch.clientX
  const dy = e.changedTouches[0].clientY - touch.clientY
  touch = null
  if (Math.abs(dx)>65 && Math.abs(dx)>2*Math.abs(dy)) {
    if (collections[Number(page)-1].groups && (dx<0 ? group===0 : group===1)) {
      main.querySelector('[data-group="'+(1-group)+'"]').click()
      return
    }
    main.querySelector('nav:last-child button:'+(dx<0?'last':'first')+'-child').click()
  }
})
