'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {subjects,rooms}=require('../site/zachet/subjects.js');
const game=require('../site/zachet/session.js');

test('У каждого билета четыре разных варианта и объяснение',()=>{
  const texts=new Set();
  for(const subject of subjects){
    assert.ok(subject.questions.length>=3);
    for(const [text,a,b,c,d,why] of subject.questions){
      assert.ok(!texts.has(text));texts.add(text);
      assert.ok([text,a,b,c,d,why].every(v=>typeof v==='string'&&v.trim()));
      assert.equal(new Set([a,b,c,d]).size,4);
    }
  }
  assert.equal(new Set(rooms.map(r=>r.number)).size,rooms.length);
});

test('До кабинета нужно дойти. Ошибка меняет билет и сохраняет верный ответ',()=>{
  const s=game.fresh();
  assert.equal(game.answer(s,0),null);
  const t=s.tasks[0];
  assert.equal(t.room,1);
  game.arrive(s,t.room);
  const q=game.current(s);
  assert.equal(q.choices[q.answer],subjects[t.id].questions[t.deck[0]][1]);
  assert.ok(game.answer(s,q.answer).ok);
  const old=game.current(s);
  assert.equal(game.answer(s,(old.answer+1)%4).ok,false);
  assert.equal(t.correct,1);
  assert.equal(s.errors,1);
  assert.notEqual(game.current(s).text,old.text);
  assert.equal(game.answer(s,game.current(s).answer).complete,true);
  assert.equal(game.done(s),1);
  game.arrive(s,t.room);
  assert.equal(game.answer(s,0),null);
  assert.equal(game.done(s),1);
});

test('Кот помогает один раз в каждом корпусе. 50/50 не удаляет верный ответ',()=>{
  const s=game.fresh();
  assert.equal(game.cat(s),true);
  assert.equal(game.cat(s),false);
  assert.equal(game.useNote(s),false);
  game.arrive(s,s.tasks[0].room);
  assert.equal(game.useNote(s),true);
  const loaded=JSON.parse(JSON.stringify(s)),q=game.current(loaded);
  assert.ok(game.valid(loaded));
  assert.equal(q.remove.length,2);
  assert.equal(q.remove.includes(q.answer),false);
  assert.equal(game.answer(loaded,q.remove[0]),null);
  assert.equal(game.useNote(loaded),false);
  assert.equal(game.answer(loaded,q.answer).ok,true);
  assert.deepEqual(game.current(loaded).remove,[]);
  loaded.building=1;
  assert.equal(game.cat(loaded),true);
  assert.equal(loaded.notes,1);
});

test('Кабинеты не пересекаются и раунд можно пройти в любом порядке',()=>{
  for(let n=1;n<=40;n++){
    const s=game.fresh(n);
    assert.ok(game.valid(s));
    assert.deepEqual(s.tasks.map(t=>rooms[t.room].building),[0,0,1,1]);
    for(const i of [3,0,2,1]){
      const t=s.tasks[i];
      s.building=rooms[t.room].building;
      assert.equal(game.arrive(s,t.room),i);
      assert.equal(s.target,i);
      const q=game.current(s);
      game.answer(s,q.answer);
      assert.notEqual(q.text,game.current(s).text);
      const stamp=game.answer(s,game.current(s).answer);
      assert.equal(stamp.complete,true);
      assert.equal(stamp.finished,i===1);
      assert.ok(game.valid(s));
    }
    assert.equal(game.done(s),4);
  }
});

test('Повреждённое сохранение нельзя загрузить',()=>{
  assert.equal(game.valid(null),false);
  assert.equal(game.valid({round:1}),false);
  const bad=game.fresh();
  bad.tasks[1].room=bad.tasks[0].room;
  assert.equal(game.valid(bad),false);
  const second=game.fresh();
  second.tasks[3].order=[3,3,2,1];
  assert.equal(game.valid(second),false);
});
