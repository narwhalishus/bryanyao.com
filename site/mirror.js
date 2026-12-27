(() => {
  'use strict'
  const id=name=>document.getElementById(name), tool=id('tool'), label=tool.querySelector('span')
  const status=id('status'), sockets=Array.from(document.querySelectorAll('.socket'))
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  const names=['A','B'], other=n=>n==='A'?'B':'A', side=n=>n==='A'?'left':'right'
  const transform=(el,t)=>el.setAttribute('transform',t)
  const visible=(el,value)=>el.setAttribute('visibility',value?'visible':'hidden')
  const mix=(a,b,t)=>a+(b-a)*t, clamp=t=>Math.min(1,Math.max(0,t)),ease=t=>.5-.5*Math.cos(Math.PI*clamp(t))
  const rad=Math.PI/180, degree=1/rad
  const hinges={A:[519,120],B:[921,420]}
  const home={},point={},paths={},original={},initial={},baseAngles={}
  const tracks=group=>Array.from(group.children,el=>({el,len:el.getTotalLength()}))
  for(const n of names){
    original[n]=['arm','pen'].map(prefix=>id(prefix+n).getAttribute('transform'))
    baseAngles[n]=Number(original[n][0].split('rotate(')[1].split(')')[0])
    paths[n]=tracks(id('trace'+n))
    initial[n]=tracks(id('finish'+n))
    // The unfinished drawing printed in the HTML already touches both tips.
    home[other(n)]=point[other(n)]=initial[n][0].el.getPointAtLength(0)
  }
  const whole='M-70 -70H70V70H-70Z'
  const gaps=new Set()
  let next='A',last='A',phase='ready',frame=0,current=null,interrupted=null

  // Each point is measured in the other gear's coordinates. The two local
  // coordinate systems are turned half a revolution relative to one another.
  function pose(n,p){
    const dx=402-p.x,dy=300-p.y,d=Math.hypot(dx,dy)
    const U=330,V=254
    const angle=Math.atan2(dy,dx)-Math.acos(Math.max(-1,Math.min(1,(U*U+d*d-V*V)/(2*U*d))))
    // Once the elbow reaches its stop, the pencil slides in the chuck.
    const a=Math.min(8.5*rad,angle),x=U*Math.cos(a),y=U*Math.sin(a)
    const b=Math.atan2(dy-y,dx-x),feed=Math.hypot(dx-x,dy-y)-V
    transform(id('arm'+n),'translate(519 120) rotate('+(a*degree)+')')
    transform(id('pen'+n),'translate('+(519+x)+' '+(120+y)+') rotate('+(b*degree)+')')
    transform(id('slide'+n),'translate('+feed+' 0)')
    if(!gaps.has(n)&&phase!=='opening'){
      const rest=baseAngles[n]
      transform(id('wheel'+n),'rotate('+((rest-a*degree)*3)+')')
    }
    point[n]=p
  }
  function park(n){
    transform(id('arm'+n),original[n][0])
    transform(id('pen'+n),original[n][1])
    id('slide'+n).removeAttribute('transform')
    id('wheel'+n).removeAttribute('transform')
    point[n]=home[n]
  }
  function portray(n){
    id('edge'+n).setAttribute('d',whole)
    visible(id('draft'+n),media.matches)
    id('marks'+n).removeAttribute('visibility')
    visible(id('finish'+n),false)
    visible(id('wheel'+n),!media.matches)
    visible(id('trace'+n),false)
    gaps.delete(n)
  }
  function controls(){
    const both=gaps.size===2,one=gaps.size===1
    tool.classList.toggle('rubbing',phase==='rub')
    tool.classList.toggle('manual',both&&phase!=='rub')
    tool.classList.toggle('restoring',phase==='fit')
    tool.classList.toggle('second',one||phase==='rub')
    label.textContent=both?'Fit a spare':one?'Erase both':'Erase a gear'
    tool.setAttribute('aria-disabled',String(phase==='fit'||both&&phase==='rub'))
    for(const button of sockets){
      const n=button.dataset.n
      button.setAttribute('aria-disabled',String(phase==='fit'||gaps.has(n)&&!both||phase==='rub'&&both))
      button.setAttribute('aria-label',both?'Fit a spare on the '+side(n):'Erase the '+side(n)+' gear')
    }
  }
  function stop(){
    cancelAnimationFrame(frame)
    frame=0
    current=null
  }
  function play(job){
    stop()
    current=job
    let start=phase==='opening'?null:performance.now()-job.elapsed
    function tick(ms){
      if(job!==current)return
      if(start===null)start=ms
      job.elapsed=clamp((ms-start)/job.duration)*job.duration
      // In reduced motion, retain the missing gear as a still for the same
      // interval. The user can still erase the other before it is repaired.
      if(!media.matches)job.render(job.elapsed)
      if(job.elapsed>=job.duration){stop();job.done();return}
      frame=requestAnimationFrame(tick)
    }
    if(media.matches&&phase!=='draw'){stop();job.done();return}
    frame=requestAnimationFrame(tick)
  }
  function paintRub(n,t){
    const [x,y]=hinges[n],k=n==='A'?1:-1
    const sweep=clamp((t-.21)/.59),height=140*sweep
    const passage=ease(Math.min(t/.23,(1-t)/.2))
    const tx=x+k*(38-62*Math.cos(3*Math.PI*sweep)),ty=y+k*(height-70)
    const angle=-16+10*Math.sin(Math.PI*3*sweep)
    transform(id('rubber'),'translate('+mix(720,tx,passage)+' '+mix(248,ty,passage)+') rotate('+angle+') scale('+( .68+.48*passage)+')')
    id('edge'+n).setAttribute('d','M-70 '+(height-70)+'h140V70H-70Z')
  }
  function clearLines(lines){
    for(const {el,len} of lines){
      el.setAttribute('stroke-dasharray',(len+1)+' '+(len+1))
      el.setAttribute('stroke-dashoffset',len+1)
    }
  }
  function blank(n){
    visible(id('wheel'+n),false)
    visible(id('draft'+n),false)
    visible(id('rubber'),false)
    id('edge'+n).setAttribute('d',whole)
    clearLines(paths[n])
    visible(id('trace'+n),false)
  }
  function traceJob(n,first=false){
    const actor=other(n), stages=[]
    let cursor=point[actor],duration=0
    function stage(ms,fn){
      stages.push({from:duration,ms,fn})
      duration+=ms
    }
    function move(dest,ms){
      const start=cursor
      stage(ms,t=>pose(actor,{x:mix(start.x,dest.x,ease(t)),y:mix(start.y,dest.y,ease(t))}))
      cursor=dest
    }
    const lines=first?initial[n]:paths[n]
    const times=first?[1070,535,495,280]:[1380,550,410,240]
    lines.forEach(({el,len},i)=>{
      if(!first||i)move(el.getPointAtLength(0),i===0?285:92)
      stage(times[i],t=>{
        const offset=Math.min(t*len,len)
        el.setAttribute('stroke-dashoffset',t===1?0:len+1-offset)
        pose(actor,el.getPointAtLength(offset))
      })
      cursor=el.getPointAtLength(len)
    })
    move(home[actor],285)
    let index=0
    return {n,actor,elapsed:0,duration,
      render(ms){
        if(gaps.has(actor))return
        while(index<stages.length){
          const step=stages[index],t=clamp((ms-step.from)/step.ms)
          step.fn(t)
          if(t<1)return
          index++
        }
      },
      done(){
        portray(n)
        park(actor);park(n)
        phase='ready'
        controls()
        status.textContent='The '+side(actor)+' arm redrew the '+side(n)+' gear. Both arms work again.'
      }
    }
  }
  function settle(){
    stop()
    for(const n of names){
      park(n)
      portray(n)
      id('wheel'+n).removeAttribute('opacity')
    }
    phase='ready'
    controls()
  }
  function startDrawing(){
    if(media.matches)return
    phase='opening'
    const pair=names.map(n=>{
      clearLines(initial[n])
      visible(id('finish'+n),true)
      return traceJob(n,true)
    })
    // The two hands have separate paths and share one clock. A small delay
    // makes the first frame legible, then they finish together and stop.
    const offsets=[220,340],duration=offsets[1]+pair[1].duration
    play({elapsed:0,duration,done:settle,render(ms){
      pair.forEach((job,i)=>{
        const t=ms-offsets[i]
        if(t<0)return
        if(t>18)visible(id('marks'+job.n),false)
        job.render(Math.min(t,job.duration))
        const level=ease((t-job.duration+300)/255)
        if(level>0){
          const wheel=id('wheel'+job.n)
          wheel.setAttribute('opacity',String(level))
          visible(wheel,true)
          if(level===1){
            visible(id('draft'+job.n),false)
            visible(id('finish'+job.n),false)
          }
        }
      })
    }})
  }
  function redraw(n){
    const actor=other(n)
    if(!gaps.has(n)||gaps.has(actor))return
    phase='draw'
    const job=interrupted&&interrupted.n===n?interrupted:traceJob(n)
    interrupted=null
    visible(id('trace'+n),true)
    controls()
    status.textContent='The '+side(actor)+' arm is drawing the '+side(n)+' gear. Erase both to stop it.'
    play(job)
  }
  function erase(n){
    if(gaps.has(n)||phase==='fit')return
    if(phase==='rub')blank(last)
    if(phase==='draw')interrupted=current
    stop()
    phase='rub';gaps.add(n);last=n;next=other(n)
    controls()
    status.textContent='Erasing the '+side(n)+' gear.'
    if(!media.matches){paintRub(n,0);visible(id('rubber'),true)}
    play({elapsed:0,duration:690,render:ms=>paintRub(n,ms/690),
      done(){
        blank(n)
        if(gaps.size===1)redraw(n)
        else{
          phase='still'
          controls()
          status.textContent='Both gears are missing. Neither arm can draw. Fit a spare to start one arm.'
        }
      }
    })
  }
  function fit(n){
    if(phase!=='still')return
    phase='fit'
    controls()
    const [x,y]=hinges[n]
    status.textContent='Fitting a spare on the '+side(n)+'.'
    if(!media.matches){transform(id('spare'),'translate(720 270) scale(.48)');visible(id('spare'),true)}
    play({elapsed:0,duration:610,
      render(ms){
        const t=ease(ms/610)
        transform(id('spare'),'translate('+mix(720,x,t)+' '+(mix(270,y,t)-32*Math.sin(Math.PI*t))+') rotate('+(t*180-180)+') scale('+(.48+.52*t)+')')
      },
      done(){
        visible(id('spare'),false)
        portray(n)
        redraw(other(n))
      }
    })
  }
  function act(n){
    if(phase==='opening')settle()
    if(phase==='still')fit(n)
    else if(gaps.size<2)erase(n)
  }
  tool.addEventListener('click',()=>act(gaps.size===2?last:next))
  tool.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      if(!e.repeat)act(e.key==='ArrowLeft'?'A':'B')
    }
    if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault()
  })
  for(const button of sockets){
    button.hidden=false
    button.addEventListener('click',()=>act(button.dataset.n))
  }
  tool.hidden=false
  controls()
  media.addEventListener('change',()=>{
    if(current){const job=current;stop();job.done()}
    for(const n of names)if(!gaps.has(n))portray(n)
  })
  startDrawing()
})();
