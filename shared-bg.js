// 共享星空背景脚本（基于 shadowmoon.html 的实现）
(function(){
  if (!document.getElementById('starCanvas')) return;
  const canvas = document.getElementById('starCanvas');
  const ctx = canvas.getContext('2d');
  function resizeCanvas(){ canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  resizeCanvas(); window.addEventListener('resize', resizeCanvas);

  class Star{ constructor(){ this.x = Math.random()*canvas.width; this.y = Math.random()*canvas.height; this.size = Math.random()*2.5+0.5; this.speedX = Math.random()*0.3-0.15; this.speedY = Math.random()*0.3-0.15; this.brightness = Math.random()*0.5+0.5; this.phase = Math.random()*Math.PI*2; this.twinkleSpeed = Math.random()*0.05+0.02 } update(){ if(this.x<0||this.x>canvas.width) this.x = Math.random()*canvas.width; if(this.y<0||this.y>canvas.height) this.y = Math.random()*canvas.height; this.x+=this.speedX; this.y+=this.speedY; this.phase+=this.twinkleSpeed; this.brightness=0.5+Math.sin(this.phase)*0.5 } draw(){ ctx.beginPath(); ctx.fillStyle = `rgba(255,255,255,${this.brightness*0.8})`; if(this.size<1.5){ ctx.fillRect(this.x,this.y,this.size,this.size); } else { ctx.arc(this.x,this.y,this.size/2,0,Math.PI*2); ctx.fill(); } } }

  class Galaxy{ constructor(){ this.gradient=null; this.x=0; this.y=0; this.width=canvas.width*1.5; this.height=canvas.height*0.2; this.angle=Math.PI/4; this.speed=0.2 } createGradient(){ this.gradient = ctx.createLinearGradient(0,0,this.width*Math.cos(this.angle),this.width*Math.sin(this.angle)); this.gradient.addColorStop(0,'rgba(212,175,55,0)'); this.gradient.addColorStop(0.3,'rgba(212,175,55,0.03)'); this.gradient.addColorStop(0.5,'rgba(212,175,55,0.05)'); this.gradient.addColorStop(0.7,'rgba(212,175,55,0.03)'); this.gradient.addColorStop(1,'rgba(212,175,55,0)') } update(){ this.x += Math.cos(this.angle)*this.speed; this.y += Math.sin(this.angle)*this.speed; if (this.x < -this.width || this.x > canvas.width || this.y < -this.height || this.y > canvas.height){ this.x = Math.random()*canvas.width - this.width/2; this.y = Math.random()*canvas.height - this.height/2 } } draw(){ if(!this.gradient) this.createGradient(); ctx.save(); ctx.translate(this.x,this.y); ctx.rotate(this.angle); ctx.fillStyle = this.gradient; ctx.fillRect(0,-this.height/2,this.width,this.height); ctx.restore(); } }

  class Glow{ constructor(){ this.radius = Math.random()*100+145; this.x = Math.random()*canvas.width; this.y = Math.random()*canvas.height; this.alpha = Math.random()*0.1+0.05; this.pulseSpeed = Math.random()*0.01+0.005; this.phase = Math.random()*Math.PI*2 } update(){ this.phase += this.pulseSpeed; this.alpha = 0.05 + Math.sin(this.phase)*0.05 } draw(){ const gradient = ctx.createRadialGradient(this.x,this.y,0,this.x,this.y,this.radius); gradient.addColorStop(0,`rgba(212,175,55,${this.alpha})`); gradient.addColorStop(1,'rgba(212,175,55,0)'); ctx.fillStyle = gradient; ctx.beginPath(); ctx.arc(this.x,this.y,this.radius,0,Math.PI*2); ctx.fill(); } }

  const stars = []; const starCount = 700; for(let i=0;i<starCount;i++) stars.push(new Star()); const galaxy = new Galaxy(); const glows = []; for(let i=0;i<3;i++) glows.push(new Glow()); const mouseParticles = [];

  class MouseParticle{ constructor(x,y){ this.x=x; this.y=y; this.vx=(Math.random()-0.5)*2; this.vy=(Math.random()-0.5)*2; this.life=60; this.size = Math.random()*3+1; this.color = `rgba(212,175,55,${Math.random()*0.6+0.2})` } update(){ this.x += this.vx; this.y += this.vy; this.life-- } draw(){ ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(this.x,this.y,this.size,0,Math.PI*2); ctx.fill(); } }

  document.addEventListener('mousemove', (e)=>{ const mx=e.clientX, my=e.clientY; if(Math.random()>0.7) mouseParticles.push(new MouseParticle(mx,my)); });

  function animate(){ ctx.fillStyle='rgba(0,0,0,0.1)'; ctx.fillRect(0,0,canvas.width,canvas.height); galaxy.update(); galaxy.draw(); glows.forEach(g=>{g.update();g.draw()}); stars.forEach(s=>{s.update();s.draw()}); for(let i=mouseParticles.length-1;i>=0;i--){ mouseParticles[i].update(); mouseParticles[i].draw(); if(mouseParticles[i].life<=0) mouseParticles.splice(i,1); } requestAnimationFrame(animate); }
  animate();
})();
