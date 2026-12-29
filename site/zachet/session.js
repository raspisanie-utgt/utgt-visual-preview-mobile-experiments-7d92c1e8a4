/* Только игровой прогресс. Расписание и учётная запись не используются. */
const Session = (campus => {
  'use strict';
  const {rooms,subjects}=campus;
  function shuffle(items) {
    const copy = items.slice();
    for(let i=copy.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [copy[i],copy[j]] = [copy[j],copy[i]];
    }
    return copy;
  }
  const integers = n=>Array.from({length:n},(_,i)=>i);
  function fresh(round = 1) {
    const tasks = [];
    for(const building of [0,1]) {
      const pool = subjects.filter(s=>s.building===building).map(s=>s.id);
      const picks = round===1 ? (building ? [3,4] : [0,1]) : shuffle(pool).slice(0,2);
      const doors = shuffle(integers(6).map(i=>i+6*building));
      if(round===1 && !building) {
        const first=subjects[picks[0]].home;
        doors.splice(doors.indexOf(first),1);
        doors.unshift(first);
      }
      picks.forEach((id,i)=>tasks.push({
        id, room:doors[i], correct:0, seen:false, hint:false, half:false,
        deck:shuffle(integers(subjects[id].questions.length)), order:shuffle([0,1,2,3])
      }));
    }
    return {round, tasks, target:0, building:0, pos:[-1,-1], cats:[false,false], notes:0, visits:[], errors:0};
  }
  const done = s=>s.tasks.filter(t=>t.correct===2).length;
  function selectTask(s,i) {
    const t=s.tasks[i];
    if(!t || t.correct===2)return false;
    s.target=i;
    return true;
  }
  function arrive(s,room) {
    if(!rooms[room]||rooms[room].building!==s.building)return -1;
    s.pos[s.building]=room;
    if(!s.visits.includes(room))s.visits.push(room);
    const i=s.tasks.findIndex(t=>t.room===room);
    if(i>=0){
      s.tasks[i].seen=true;
      selectTask(s,i);
    }
    return i;
  }
  function cat(s) {
    if(s.cats[s.building])return false;
    s.cats[s.building]=true;s.notes++;
    return true;
  }
  function current(s) {
    const t=s.tasks[s.target];
    const subject=subjects[t.id], [text,...a]=subject.questions[t.deck[0]];
    const choices=t.order.map(n=>a[n]);
    const remove=t.half?t.order.filter(n=>n!==0).slice(0,2).map(n=>t.order.indexOf(n)):[];
    return {text,choices,remove,answer:t.order.indexOf(0),explanation:a[4]};
  }
  function useNote(s) {
    const t=s.tasks[s.target];
    if(!s.notes || t.half || t.correct>=2 || s.pos[s.building]!==t.room)return false;
    s.notes--; t.half=true;
    return true;
  }
  function answer(s,slot) {
    const t=s.tasks[s.target],q=current(s);
    if(!Number.isInteger(slot)||slot<0||slot>=4||t.correct>=2||s.pos[s.building]!==t.room||q.remove.includes(slot))return null;
    const ok=slot===q.answer;
    const card=t.deck.shift();
    if(ok)t.correct++;
    else {s.errors++;t.deck.push(card);}
    t.half=false;
    t.order=shuffle([0,1,2,3]);
    if(t.correct===2) {
      const next=s.tasks.findIndex(a=>a.correct<2 && subjects[a.id].building===s.building);
      const other=s.tasks.findIndex(a=>a.correct<2);
      if(other!==-1)s.target=next!==-1?next:other;
    }
    return {ok, complete:t.correct===2, finished:done(s)===4};
  }
  const unique=(list,n,max)=>Array.isArray(list)&&list.length===n&&new Set(list).size===n&&
    list.every(i=>Number.isInteger(i)&&i>=0&&i<max);
  function valid(s) {
    if(!s||!Array.isArray(s.tasks)||s.tasks.length!==4||![0,1].includes(s.building)||
       !Number.isSafeInteger(s.round)||s.round<1||!Number.isSafeInteger(s.errors)||s.errors<0||
       !Number.isInteger(s.target)||!s.tasks[s.target]||!Array.isArray(s.pos)||s.pos.length!==2||
       !s.pos.every((i,b)=>i===-1||(Number.isInteger(i)&&rooms[i]?.building===b))||
       !Array.isArray(s.visits)||!unique(s.visits,s.visits.length,rooms.length)||
       !Array.isArray(s.cats)||s.cats.length!==2||!s.cats.every(c=>typeof c==='boolean')||
       !Number.isInteger(s.notes)||s.notes<0||s.notes>s.cats.filter(Boolean).length||
       s.tasks.some(t=>!t)||!unique(s.tasks.map(t=>t.id),4,subjects.length)||
       !unique(s.tasks.map(t=>t.room),4,rooms.length))return false;
    return s.tasks.every(t=>[0,1,2].includes(t.correct)&&rooms[t.room].building===subjects[t.id].building&&
      [t.seen,t.hint,t.half].every(flag=>typeof flag==='boolean')&&unique(t.order,4,4)&&
      unique(t.deck,subjects[t.id].questions.length-t.correct,subjects[t.id].questions.length))&&
      (done(s)===4||s.tasks[s.target].correct<2);
  }
  return {fresh,done,arrive,cat,selectTask,current,useNote,answer,valid};
})(typeof module !== 'undefined'?require('./subjects.js'):Campus);
if (typeof module !== 'undefined') module.exports=Session;
