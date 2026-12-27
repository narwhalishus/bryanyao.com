// A plain link to the complete PNG remains usable without dialog support.
(() => {
  'use strict'
  if(typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return
  for(const link of document.querySelectorAll('[data-picture]')){
    const popup=document.getElementById(link.dataset.picture)
    const image=popup.querySelector('img')
    const reading=popup.querySelector('.reading')
    const close=popup.querySelector('.close')
    const zoom=popup.querySelector('.zoom')
    const more=popup.querySelector('.more')
    const details=popup.querySelector('details')
    link.setAttribute('aria-haspopup','dialog')
    link.setAttribute('aria-controls',popup.id)
    image.draggable=false
    let drag=null,dragged=false,frame=0
    const enlarged=()=>reading.classList.contains('enlarged')
    const nearEnd=()=>reading.scrollHeight-reading.clientHeight-reading.scrollTop<3
    function updateCue(){
      frame=0
      if(!popup.open)return
      const fits=reading.scrollHeight<=reading.clientHeight+more.offsetHeight+2
      more.hidden=enlarged()||fits
      if(!more.hidden){
        const end=nearEnd()
        const label=end?'Back to image':'More below'
        if(more.firstChild.data!==label){
          more.firstChild.data=label
          more.lastElementChild.textContent=end?' ↑':' ↓'
        }
      }
    }
    function queueCue(){
      if(!frame)frame=requestAnimationFrame(updateCue)
    }
    function fit(){
      reading.classList.remove('enlarged','dragging')
      zoom.textContent='Zoom in'
      drag=null
      reading.scrollTop=0
      reading.scrollLeft=0
      queueCue()
    }
    link.addEventListener('click',e=>{
      if(e.defaultPrevented||e.button!==0||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey)return
      e.preventDefault()
      details.open=window.matchMedia('(max-width: 640px)').matches
      image.loading='eager'
      more.hidden=true
      popup.showModal()
      document.documentElement.classList.add('viewing')
      fit()
    })
    popup.addEventListener('close',()=>{
      document.documentElement.classList.remove('viewing')
      link.focus({preventScroll:true})
      drag=null
    })
    popup.addEventListener('click',e=>{
      if(e.target!==popup)return
      const b=popup.getBoundingClientRect()
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)popup.close()
    })
    close.addEventListener('click',()=>popup.close())
    function magnify(x,y){
      if(enlarged()){fit();return}
      reading.classList.add('enlarged')
      zoom.textContent='Fit width'
      more.hidden=true
      const position=()=>{
        if(!popup.open||!enlarged())return
        if(x===null){
          // On Godel skip the sidebar to begin at the first line of the chat.
          reading.scrollLeft=popup.id==='godel-picture'?image.offsetWidth*.22:0
          reading.scrollTop=0
        }else{
          reading.scrollLeft=x*image.offsetWidth-reading.clientWidth/2
          reading.scrollTop=y*image.offsetHeight-reading.clientHeight/2
        }
      }
      if(image.complete)position()
      else image.addEventListener('load',position,{once:true})
    }
    // Keep native touch and trackpad scrolling. Desktop dragging pans without
    // turning the release into another click. Keyboard arrows pan the same region.
    image.addEventListener('pointerdown',e=>{
      dragged=false
      if(!enlarged()||e.button!==0||e.pointerType==='touch'||!e.isPrimary)return
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:reading.scrollLeft,top:reading.scrollTop}
      image.setPointerCapture(e.pointerId)
    })
    image.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return
      const dx=drag.x-e.clientX,dy=drag.y-e.clientY
      if(!dragged&&Math.hypot(dx,dy)<4)return
      dragged=true
      reading.classList.add('dragging')
      reading.scrollLeft=drag.left+dx
      reading.scrollTop=drag.top+dy
    })
    image.addEventListener('lostpointercapture',()=>{
      reading.classList.remove('dragging')
      drag=null
    })
    image.addEventListener('click',e=>{
      if(dragged){dragged=false;return}
      const b=image.getBoundingClientRect()
      magnify((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)
    })
    zoom.addEventListener('click',()=>{
      magnify(null,null)
      if(enlarged())reading.focus({preventScroll:true})
    })
    more.addEventListener('click',()=>{
      reading.scrollTop=nearEnd()?0:reading.scrollTop+Math.max(1,reading.clientHeight-48)
      queueCue()
    })
    reading.addEventListener('scroll',queueCue,{passive:true})
    image.addEventListener('load',queueCue)
    details.addEventListener('toggle',()=>{
      if(!popup.open)return
      if(details.open&&document.activeElement===details.querySelector('summary')){
        updateCue()
        reading.scrollTop=details.offsetTop
      }
      queueCue()
    })
    if(typeof ResizeObserver!=='undefined'){
      const observer=new ResizeObserver(queueCue)
      for(const part of [reading,details,image])observer.observe(part)
    }
    window.addEventListener('resize',queueCue,{passive:true})
  }
})();

