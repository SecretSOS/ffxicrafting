// CHOCO.* — Chocobo Raising & Digging engine
// Source: phoenix-server/scripts/globals/hobbies/chocobo_raising/*.lua (identical to lsb-server as of 2026-12-17)
//         phoenix-server/modules/phoenix/lua/globals/hobbies/chocobo_digging/pxi_digging_logic.lua (Phoenix digging)
//         lsb-server/scripts/globals/hobbies/chocobo_digging/logic.lua (upstream digging, used only if DIG_STATS_APPLY)
var CHOCO={};

// ── Settings (settings.lua) ──
CHOCO.DAY_LENGTH=86400; // seconds per raising day = 1 Earth day
CHOCO.DAYS_TO_CHICK=4;
CHOCO.DAYS_TO_ADOLESCENT=19;
CHOCO.DAYS_TO_ADULT1=29;
CHOCO.DAYS_TO_ADULT2=43;
CHOCO.DAYS_TO_ADULT3=64; // growth stabilises — no more stat drops
CHOCO.DAYS_TO_ADULT4=129; // retirement
CHOCO.STAT_POS_MULT=1.0; // statPositiveMultiplier
CHOCO.STAT_NEG_MULT=1.0; // statNegativeMultiplier
CHOCO.GIL_MULT=1.0;      // gilMultiplier
CHOCO.STAT_GROWTH_CAP=639; // STR+END+DSC+RCP cap; 0 = no cap
CHOCO.RIDING_SPEED_BASE=80;
CHOCO.RIDING_SPEED_PER_RANK=2.5;
CHOCO.RIDING_SPEED_MAX_RANK=8;
CHOCO.RIDING_TIME_BASE=17;
CHOCO.RIDING_TIME_PER_RANK=4;
CHOCO.RIDING_TIME_MAX_RANK=7;

// ── Constants (constants.lua) ──
CHOCO.AFFECTION_PER_PLAN_ARROW=2; // Guess: affectionPerPlanArrow
CHOCO.STAT_PER_PLAN_ARROW=[2,3]; // statPerPlanArrow, min/max raw per arrow
CHOCO.STAT_PER_FOOD_ARROW=2;
CHOCO.FORGET_CHANCE=25; // Lethe Consomme/Potage

CHOCO.RANKS=['F','E','D','C','B','A','S','SS'];
CHOCO.RANK_NAMES=['Poor','Substandard','A Bit Deficient','Average','Better than Average','Impressive','Outstanding','First-class'];

// ── Stages ──
CHOCO.STAGES=[
  {id:0,name:'Egg',       start:0,  end:3,   label:'Egg'},
  {id:1,name:'Chick',     start:4,  end:18,  label:'Chick'},
  {id:2,name:'Adolescent',start:19, end:28,  label:'Adolescent'},
  {id:3,name:'Adult 1',   start:29, end:42,  label:'Adult 1'},
  {id:4,name:'Adult 2',   start:43, end:63,  label:'Adult 2'},
  {id:5,name:'Adult 3',   start:64, end:128, label:'Adult 3'},
  {id:6,name:'Retired',   start:129,end:9999,label:'Retired'}
];

// ── Care Plans (constants.lua: carePlanData) ──
// stats = [STR,END,DSC,RCP] arrows; affection = arrows; energy = next-day cost
// poorEnergy = extra cost on poor day; difficulty for success roll
// successStats = stat fields averaged for success chance; pay = [good, poor] gil
CHOCO.PLANS=[
  {id:0,  name:'Basic Care',           stats:[1,1,1,1],     aff:-1, energy:2,  poorE:0, diff:1, sStats:['aff'],          pay:null, stage:0},
  {id:1,  name:'Resting',              stats:[0,0,0,0],     aff:1,  energy:0,  poorE:0, diff:1, sStats:['end'],          pay:null, stage:1},
  {id:2,  name:'Taking a Walk',        stats:[2,2,-1,-1],   aff:-2, energy:3,  poorE:0, diff:2, sStats:['str','end'],    pay:null, stage:1},
  {id:3,  name:'Listening to Music',   stats:[-1,-1,2,2],   aff:-2, energy:3,  poorE:0, diff:2, sStats:['dis','rec'],    pay:null, stage:1},
  {id:4,  name:'Exercising Alone',     stats:[2,0,-2,-1],   aff:-3, energy:4,  poorE:0, diff:2, sStats:['str'],          pay:null, stage:2},
  {id:5,  name:'Exercising in Group',  stats:[0,2,-1,-2],   aff:-3, energy:4,  poorE:0, diff:3, sStats:['end'],          pay:null, stage:2},
  {id:6,  name:'Playing w/ Children',  stats:[-2,-1,2,0],   aff:-3, energy:4,  poorE:0, diff:2, sStats:['dis'],          pay:null, stage:2},
  {id:7,  name:'Playing w/ Chocobos',  stats:[-1,-2,0,2],   aff:-3, energy:4,  poorE:0, diff:3, sStats:['rec'],          pay:null, stage:2},
  {id:8,  name:'Carrying Packages',    stats:[3,3,-3,-3],   aff:-3, energy:13, poorE:3, diff:4, sStats:['end','str'],    pay:[200,100], stage:2},
  {id:9,  name:'Exhibiting to Public', stats:[-3,-3,3,3],   aff:-4, energy:13, poorE:3, diff:4, sStats:['dis','rec'],    pay:[200,100], stage:2},
  {id:10, name:'Delivering Messages',  stats:[4,0,0,-3],    aff:-5, energy:26, poorE:6, diff:5, sStats:['str','dis'],    pay:[400,200], stage:3},
  {id:11, name:'Digging for Treasure', stats:[0,-3,4,0],    aff:-5, energy:26, poorE:6, diff:5, sStats:['dis','str'],    pay:[400,200], stage:3},
  {id:12, name:'Acting in a Play',     stats:[-3,0,0,4],    aff:-5, energy:26, poorE:6, diff:5, sStats:['rec','dis'],    pay:[400,200], stage:3}
];

// ── Foods (constants.lua: validFoods) ──
// hunger/affection are raw points (32 per rank). stats are arrows of [STR,END,DSC,RCP].
// randomStat: {stats:[indices], chance:%, lowers:bool, eitherWay:bool}
CHOCO.FOODS=[
  {name:'Gysahl Greens',          hunger:104, aff:8,   stats:null, random:null, cure:null, energy:null, special:null},
  {name:'Sharug Greens',          hunger:64,  aff:8,   stats:null, random:{stats:[0,1],chance:15}, cure:null, energy:null, special:null},
  {name:'Azouph Greens',          hunger:128, aff:24,  stats:null, random:{stats:[2,3],chance:15}, cure:null, energy:null, special:null},
  {name:'Vomp Carrot',            hunger:96,  aff:8,   stats:[1,1,-1,-1], random:null, cure:null, energy:null, special:null},
  {name:'Zegham Carrot',          hunger:96,  aff:8,   stats:[-1,-1,1,1], random:null, cure:null, energy:null, special:null},
  {name:"San d'Orian Carrot",     hunger:96,  aff:8,   stats:null, random:{stats:[0,1,2,3],chance:15}, cure:null, energy:null, special:null},
  {name:'Cupid Worm',             hunger:80,  aff:120, stats:[-1,-1,0,0], random:null, cure:null, energy:null, special:null},
  {name:'Parasite Worm',          hunger:64,  aff:0,   stats:null, random:{stats:[0,1,2,3],chance:100,lowers:true}, cure:null, energy:null, special:'rerollGene'},
  {name:'Gregarious Worm',        hunger:224, aff:0,   stats:[0,0,-1,-1], random:null, cure:null, energy:20, special:null},
  {name:'Chocolixir',             hunger:128, aff:0,   stats:null, random:null, cure:null, energy:100, special:null},
  {name:'Hi-Chocolixir',          hunger:96,  aff:0,   stats:null, random:null, cure:null, energy:100, special:null},
  {name:'Gausebit Wildgrass',     hunger:16,  aff:8,   stats:null, random:null, cure:'Injured', energy:null, special:null},
  {name:'Tokopekko Wildgrass',    hunger:16,  aff:8,   stats:null, random:null, cure:'Sick/Very Ill', energy:null, special:null},
  {name:'Garidav Wildgrass',      hunger:16,  aff:8,   stats:null, random:null, cure:'Stomachache', energy:null, special:null},
  {name:'Celerity Salad',         hunger:96,  aff:0,   stats:null, random:null, cure:'All bad', energy:null, special:null},
  {name:'Tornado Salad',          hunger:64,  aff:0,   stats:null, random:null, cure:'All bad', energy:null, special:null},
  {name:'Chocotonic',             hunger:32,  aff:-48, stats:null, random:null, cure:null, energy:null, special:'wakes (alone only)'},
  {name:'Vegetable Paste',        hunger:16,  aff:0,   stats:null, random:null, cure:null, energy:null, special:'chick: 64 hunger, +16 aff'},
  {name:'Herb Paste',             hunger:32,  aff:-48, stats:null, random:null, cure:null, energy:null, special:'chick: 64 hunger, +16 aff, cures illness/injury'},
  {name:'Carrot Paste',           hunger:64,  aff:24,  stats:null, random:{stats:[0,1,2,3],chance:100,eitherWay:true}, cure:null, energy:null, special:'chick: 160 hunger, +8 aff'},
  {name:'Worm Paste',             hunger:32,  aff:0,   stats:null, random:null, cure:null, energy:null, special:'chick: 128 hunger, +24 aff, −2 random stat'},
  {name:'Lethe Consommé',         hunger:64,  aff:8,   stats:null, random:null, cure:null, energy:null, special:'25% per feeding to forget ability'},
  {name:'Lethe Potage',           hunger:64,  aff:8,   stats:null, random:null, cure:null, energy:null, special:'25% per feeding to forget ability'}
];

// ── Conditions (constants.lua: odds, conditionEndOdds) ──
CHOCO.CONDITIONS=[
  {name:'Injured',         onset:'6% (paid plans)',   endChance:33, cure:'Gausebit Wildgrass'},
  {name:'Sick',            onset:'10% adult, 5% chick', endChance:40, cure:'Tokopekko Wildgrass'},
  {name:'Stomachache',     onset:'10% forced feed',   endChance:65, cure:'Garidav Wildgrass'},
  {name:'Lonely',          onset:'25% (aff rank 0)',  endChance:33, cure:'Time'},
  {name:'High Spirits',    onset:'90% hatch d5-6, 20% chick, 10% adol', endChance:50, cure:null},
  {name:'Sleeping',        onset:'100% on Rest days', endChance:100, cure:'Chocotonic'},
  {name:'Very Ill',        onset:'21% of Sick',       endChance:33, cure:'Tokopekko Wildgrass'},
  {name:'Bored',           onset:'21% adult, 10% adol', endChance:25, cure:'Compete action'},
  {name:'Spoiled',         onset:'1%',                endChance:100, cure:'Scold action'},
  {name:'Run Away',        onset:'4% (aff rank 0)',   endChance:100, cure:'Returns next day'},
  {name:'Lovesick',        onset:'8% from day 43',    endChance:50, cure:'Time'}
];

// ── Abilities (walks.lua: storyDiscernment) ──
CHOCO.ABILITIES=[
  {name:'Gallop',          story:'Story of an Impatient Chocobo', dscGate:64,  trainer:'Hantileon', effect:'+1 STR rank for riding speed. No digging effect.'},
  {name:'Canter',          story:'Story of a Curious Chocobo',    dscGate:96,  trainer:'Brutus',    effect:'+1 END rank for riding time'},
  {name:'Burrow',          story:'Story of a Worrisome Chocobo',  dscGate:64,  trainer:'Zopago',    effect:'30% of finds come from the zone Burrow table instead (Phoenix beta, not live yet)'},
  {name:'Bore',            story:'Story of a Youthful Chocobo',   dscGate:160, trainer:'Pulonono',  effect:'30% of finds come from the zone Bore table instead (Phoenix beta, not live yet)'},
  {name:'Auto-Regen',      story:'Story of a Happy Chocobo',      dscGate:64,  trainer:null,        effect:'HP regen while riding'},
  {name:'Treasure Finder', story:'Story of a Diligent Chocobo',   dscGate:64,  trainer:null,        effect:'None on Phoenix. Era effect was Hot and Cold only.'}
];

// Where stories come from (walks.lua: trainers, stories)
// Third meeting with the trainer gives the story key item.
CHOCO.STORY_SOURCES=[
  {ability:'Gallop',   trainer:'Hantileon', sandy:'Short', bastok:'Regular',  windy:'Regular'},
  {ability:'Burrow',   trainer:'Zopago',    sandy:'Regular',bastok:'Short',   windy:'Long (shared)'},
  {ability:'Bore',     trainer:'Pulonono',  sandy:'Long (shared)',bastok:'Long (shared)',windy:'Short'},
  {ability:'Canter',   trainer:'Brutus',    sandy:'Long (shared)',bastok:'Long (shared)',windy:'Long (shared)'},
  {ability:'Auto-Regen',trainer:null,       sandy:'Win 3 Compete', bastok:'Win 3 Compete', windy:'Win 3 Compete'},
  {ability:'Treasure Finder',trainer:null,  sandy:'Lost Chick quest',bastok:'Lost Chick quest',windy:'Lost Chick quest'}
];

CHOCO.LEARN_CHANCE=25; // walks.learnChance — 25% per telling

// Walk energy costs: [clear, bad weather] (constants.lua: careActionEnergy)
CHOCO.WALK_ENERGY={short:[24,30], regular:[32,40], long:[38,48]};
CHOCO.STORY_ENERGY=[11,14]; // Interested in your story
CHOCO.COMPETE_ENERGY=[27,34];

// Meeting chances per walk type (walks.lua: eventChance) [meeting%, item%]
CHOCO.WALK_EVENT_CHANCE={short:[21,18], regular:[15,26], long:[18,15]};

// Affection rank names (constants.lua)
CHOCO.AFF_RANKS=["Doesn't Care",'Can Endure','Slightly Enjoys','Likes','Likes Pretty Well','Likes A Lot','All The Time','Parent'];

// ── Appearance (model.lua L34, L490-500) ──
CHOCO.APPEARANCE_THRESHOLD=96; // C rank = Average, not 128

// ── Digging ──
// Phoenix replaces xi.chocoboDig.start with its own module:
//   phoenix-server/modules/phoenix/lua/globals/hobbies/chocobo_digging/pxi_digging_logic.lua
// It follows the rules from before the June 7, 2016 update: chocobo stats do nothing for digging,
// the daily limit is a flat DIG_FATIGUE, and Treasure Finder has no digging effect.
// Bore and Burrow: on a successful dig, each has a 30% chance to take the find from its own
// zone table (tried in random order with both). Added on the beta branch 2026-12-16
// ("Add era Burrow and Bore digging"); the live branch (2026-12-14) has no ability effect at all.
// Elemental ores are on neither table, so each ability costs ~30% of elemental ore finds.
CHOCO.DIG_STATS_APPLY=false;   // false = Phoenix rules; true = upstream LSB logic.lua (2016 retail rules)
CHOCO.DIG_ABILITY_SWAP=30;     // pxi_digging_logic.lua handleAbilityRoll: % per ability
CHOCO.DIG_ABILITIES_LIVE=false; // flip once the beta digging update reaches the live branch
// Upstream LSB values (logic.lua: xi.chocoboDig.personal), used only when DIG_STATS_APPLY is true
CHOCO.DIG_FATIGUE=100;
CHOCO.DIG_END_PER_EXTRA=2;    // endurancePerExtraDig
CHOCO.DIG_MAX_EXTRA=100;      // maxExtraDigs
CHOCO.DIG_RARE_BELOW=100;     // rareRateBelow
CHOCO.DIG_RCP_PER_RANK=0.05;  // receptivityPerRank
CHOCO.DIG_KEEP_GREENS_PER_RANK=5; // keepGreensPerRank

// ══════════════════════════════════════════
// Pure Functions
// ══════════════════════════════════════════

CHOCO.clamp=function(v,lo,hi){return Math.max(lo,Math.min(hi,v));};

// Stat rank: floor(stat/32), capped at 7 (SS)
// Source: constants.lua numberToRank
CHOCO.rankIdx=function(val){return Math.min(7,Math.floor(val/32));};
CHOCO.rank=function(val){return CHOCO.RANKS[CHOCO.rankIdx(val)];};

// Affection rank: floor(aff/32), capped at 7 (Parent)
// Source: constants.lua affectionToAffectionRank
CHOCO.affRank=function(aff){return Math.min(7,Math.floor(aff/32));};
CHOCO.affRankName=function(aff){return CHOCO.AFF_RANKS[CHOCO.affRank(aff)];};

CHOCO.stageAt=function(day){
  for(var i=CHOCO.STAGES.length-1;i>=0;i--){if(day>=CHOCO.STAGES[i].start)return CHOCO.STAGES[i];}
  return CHOCO.STAGES[0];
};

// Success chance for a care plan
// Source: care_plan.lua successChance
// p = clamp(60 + affectionRank*5 + floor(avgRank(successStats)*3) - difficulty*5, 5, 95)
CHOCO.successChance=function(state,plan){
  var statRank=0;
  var fields=plan.sStats;
  for(var i=0;i<fields.length;i++){
    var f=fields[i];
    if(f==='aff') statRank+=CHOCO.affRank(state.aff);
    else if(f==='str') statRank+=CHOCO.rankIdx(state.str);
    else if(f==='end') statRank+=CHOCO.rankIdx(state.end);
    else if(f==='dis') statRank+=CHOCO.rankIdx(state.dis);
    else if(f==='rec') statRank+=CHOCO.rankIdx(state.rec);
  }
  statRank=statRank/fields.length;
  var affR=CHOCO.affRank(state.aff);
  return CHOCO.clamp(60+affR*5+Math.floor(statRank*3)-plan.diff*5, 5, 95);
};

// Expected raw stat change per arrow direction (mean of statPerPlanArrow)
// Source: care_plan.lua — per arrow, random in [2,3]
CHOCO.meanPerArrow=function(){return(CHOCO.STAT_PER_PLAN_ARROW[0]+CHOCO.STAT_PER_PLAN_ARROW[1])/2;};

// Apply the stat growth cap. Returns the actual change allowed.
// Source: care_plan.lua addToStat
CHOCO.capChange=function(state,change){
  if(change<=0||CHOCO.STAT_GROWTH_CAP<=0)return change;
  var total=state.str+state.end+state.dis+state.rec;
  return Math.min(change,Math.max(CHOCO.STAT_GROWTH_CAP-total,0));
};

// Expected stat changes for one day on a plan (expected values, not random)
// Source: care_plan.lua runCarePlan
CHOCO.expectedDay=function(state,plan,day){
  var pct=CHOCO.successChance(state,plan)/100;
  var mean=CHOCO.meanPerArrow();
  var stable=day>=CHOCO.DAYS_TO_ADULT3;
  var statFields=['str','end','dis','rec'];
  var changes={str:0,end:0,dis:0,rec:0,aff:0,ene:0,gil:0,success:pct*100};

  if(plan.id===0){
    // Basic Care: each stat independently +1 on 1/6 roll (care_plan.lua L172-176)
    for(var i=0;i<4;i++){
      var rawGain=1/6;
      // On poor day (1-pct), gain is halved
      var ev=rawGain*pct; // a poor day halves the +1 toward zero: floor(1/2) = 0
      if(stable){changes[statFields[i]]=ev;}
      else{changes[statFields[i]]=ev;} // Basic Care always positive, stable doesn't matter
    }
  }else{
    for(var i=0;i<4;i++){
      var arrows=plan.stats[i];
      if(arrows===0)continue;
      var rawMag=Math.abs(arrows)*mean;
      var sign=arrows>0?1:-1;
      // Good day: full change. Poor day: floor(|change|/2) — using expected halving
      var goodChange=sign*rawMag;
      var poorChange=sign*Math.floor(rawMag/2);
      if(stable&&sign<0){goodChange=0;poorChange=0;}
      changes[statFields[i]]=goodChange*pct+poorChange*(1-pct);
    }
  }

  // Affection: arrows * affectionPerPlanArrow
  changes.aff=plan.aff*CHOCO.AFFECTION_PER_PLAN_ARROW;

  // Energy: refill to 100 minus cost each day
  var goodEne=100-plan.energy;
  var poorEne=100-plan.energy-plan.poorE;
  changes.ene=goodEne*pct+poorEne*(1-pct);

  // Gil earned
  if(plan.pay){
    changes.gil=Math.floor((plan.pay[0]*pct+plan.pay[1]*(1-pct))*CHOCO.GIL_MULT);
  }

  return changes;
};

// Full simulation using expected values
// plan set on day N first runs on day N+2 (model.lua L415)
CHOCO.simulate=function(goal,options){
  options=options||{};
  var state={str:0,end:0,dis:0,rec:0,aff:128,ene:100};
  var schedule=[];
  var totalGil=0;
  var goalStat=goal==='speed'?'str':goal==='time'?'end':goal==='dig'?'dis':'str';
  var feedAff=options.feedAff||8; // Gysahl Greens affection per day

  for(var day=0;day<=128;day++){
    var stage=CHOCO.stageAt(day);

    // Choose plan
    var chosen=CHOCO.choosePlan(state,stage,goalStat,day,options);
    var ev=CHOCO.expectedDay(state,chosen,day);

    // Apply stat changes with cap
    var statFields=['str','end','dis','rec'];
    for(var i=0;i<4;i++){
      var ch=ev[statFields[i]];
      if(ch>0){ch=CHOCO.capChange(state,ch);}
      state[statFields[i]]=CHOCO.clamp(Math.round(state[statFields[i]]+ch),0,255);
    }

    // Affection: plan + feed
    state.aff=CHOCO.clamp(state.aff+ev.aff+feedAff,0,255);

    // Energy refills each day (not cumulative)
    state.ene=Math.round(ev.ene);

    totalGil+=ev.gil;

    schedule.push({
      day:day,plan:chosen,
      stats:{str:state.str,end:state.end,dis:state.dis,rec:state.rec,aff:state.aff,ene:state.ene},
      stage:stage,success:Math.round(ev.success),earned:totalGil
    });
  }
  return {schedule:schedule,finalStats:state,totalGil:totalGil};
};

// Choose the best plan for this stage/goal
CHOCO.choosePlan=function(state,stage,goalStat,day,options){
  if(stage.id===0)return CHOCO.PLANS[0]; // Egg: Basic Care only
  var avail=CHOCO.availPlans(stage.id);

  // For dig goal: switch to DIS-focused once available, but use Exhibiting as stepping stone
  var goalIdx=goalStat==='str'?0:goalStat==='end'?1:goalStat==='dis'?2:3;

  var best=null,bestScore=-999;
  for(var i=0;i<avail.length;i++){
    var p=avail[i];
    if(p.id===1)continue; // Skip Resting — sets SLEEPING condition (model.lua L383-386)
    var score=p.stats[goalIdx];
    if(score>bestScore){bestScore=score;best=p;}
  }
  if(!best)best=CHOCO.PLANS[0];
  return best;
};

CHOCO.availPlans=function(stageId){
  var out=[];
  for(var i=0;i<CHOCO.PLANS.length;i++){
    var p=CHOCO.PLANS[i];
    if(stageId===0&&p.id!==0)continue;
    if(p.stage<=stageId)out.push(p);
    else if(stageId>=3&&p.stage<=3)out.push(p);
  }
  return out;
};

// ── Riding (settings.lua, whistle.lua) ──
// Speed: 80 + 2.5 * min(STRrank + Gallop + PurpleSilks, 8) percent
// Purple Silks only count while worn
CHOCO.ridingSpeed=function(strVal,hasGallop,hasSilks){
  var ranks=CHOCO.rankIdx(strVal)+(hasGallop?1:0)+(hasSilks?1:0);
  ranks=Math.min(ranks,CHOCO.RIDING_SPEED_MAX_RANK);
  return CHOCO.RIDING_SPEED_BASE+ranks*CHOCO.RIDING_SPEED_PER_RANK;
};

// Time: 17 + 4 * min(ENDrank + Canter, 7) minutes
// Red Racing Silks add PERSONAL_CHOCOBO_TIME on top, NOT a rank
CHOCO.ridingTime=function(endVal,hasCanter){
  var ranks=CHOCO.rankIdx(endVal)+(hasCanter?1:0);
  ranks=Math.min(ranks,CHOCO.RIDING_TIME_MAX_RANK);
  return CHOCO.RIDING_TIME_BASE+ranks*CHOCO.RIDING_TIME_PER_RANK;
};

// ── Digging effects (logic.lua) ──
// Daily dig limit: DIG_FATIGUE + min(floor(END/endurancePerExtraDig), maxExtraDigs)
CHOCO.digLimit=function(endVal){
  if(!CHOCO.DIG_STATS_APPLY)return CHOCO.DIG_FATIGUE;
  return CHOCO.DIG_FATIGUE+Math.min(Math.floor(endVal/CHOCO.DIG_END_PER_EXTRA),CHOCO.DIG_MAX_EXTRA);
};

// Greens keep chance: (DSCrank - 1) * keepGreensPerRank %
// Rank E (1) keeps none; each rank above adds 5%
CHOCO.keepGreensChance=function(dscVal){
  if(!CHOCO.DIG_STATS_APPLY)return 0;
  return Math.max(0,(CHOCO.rankIdx(dscVal)-1)*CHOCO.DIG_KEEP_GREENS_PER_RANK);
};

// Rare item boost: items with rate < 100 get * (1 + RCPrank * 0.05)
CHOCO.rareBoost=function(rcpVal){
  if(!CHOCO.DIG_STATS_APPLY)return 1;
  return 1+CHOCO.rankIdx(rcpVal)*CHOCO.DIG_RCP_PER_RANK;
};

// Can learn ability check
// Source: walks.lua storyDiscernment
CHOCO.canLearn=function(abilityName,state){
  for(var i=0;i<CHOCO.ABILITIES.length;i++){
    if(CHOCO.ABILITIES[i].name===abilityName){
      return state.dis>=CHOCO.ABILITIES[i].dscGate;
    }
  }
  return false;
};

// Meeting chance per walk type, adjusted for RCP
// Source: walks.lua meetingChance — bonus = floor(max(RCP-63,0)/16)
CHOCO.meetingChance=function(rcpVal,walkType){
  var bonus=Math.floor(Math.max((rcpVal||0)-63,0)/16);
  var base=CHOCO.WALK_EVENT_CHANCE[walkType];
  return base?base[0]+bonus:0;
};

// Expected walks to earn a story (meet 3 times)
// For exclusive walks (short/regular): 3 / (meetingChance/100)
// For shared long walks (2 candidates): 3 / (meetingChance/100 * 0.5)
CHOCO.expectedWalksToStory=function(rcpVal,walkType,shared){
  var chance=CHOCO.meetingChance(rcpVal,walkType)/100;
  if(shared)chance*=0.5;
  if(chance<=0)return Infinity;
  return Math.ceil(3/chance);
};

// ── Bore and Burrow tables (phoenix-server beta, pxi_digging_data.lua xi.chocoboDig.abilityTable) ──
// Item names only, most common first. Weights are developer estimates (see the file header).
(function(){
  var ORE_B=['Flint Stone','Gold Ore','Platinum Ore','Aluminum Ore','Darksteel Ore','Adaman Ore','Orichalcum Ore'];
  var ORE_BK=['Flint Stone','Gold Ore','Platinum Ore','Aluminum Ore','Darksteel Ore','Kaolin','Adaman Ore','Orichalcum Ore'];
  var BONES=['Bone Chip','Seashell','Fish Scales','High-Quality Pugil Scales','Turtle Shell','Titanictus Shell','Demon Horn','Wyvern Scales','Demon Skull','Dragon Scales'];
  var LOGS=['Arrowwood Log','Yew Log','Elm Log','Oak Log','Mahogany Log','Ebony Log','Rosewood Log','Ancient Lumber','Lacquer Tree Log'];
  var CRYS=['Fire Crystal','Ice Crystal','Wind Crystal','Earth Crystal','Lightning Crystal','Water Crystal','Light Crystal','Dark Crystal'];
  var FEATH=['Black Chocobo Feather','Phoenix Feather','Red Moko Grass','Spider Web','Giant Bird Plume'];
  var GINS=['Yellow Ginseng','Wildgrass Seeds','Tree Cuttings'];
  var SHROOM=['Sleepshroom','Woozyshroom','Danceshroom','Deathball','Puffball','King Truffle'];
  var COINS=['Beastcoin','Silver Beastcoin','Mythril Beastcoin','Gold Beastcoin','Platinum Beastcoin'];
  var GREENS=['Gysahl Greens','Chamomile','Ginger Root','Napa'];
  var SEEDS=['Grain Seeds','Herb Seeds','Vegetable Seeds','Fruit Seeds','Wildgrass Seeds','Tree Cuttings','Cactus Stems'];
  CHOCO.DIG_ABILITY_TABLES={
    bore:{
      'bhaflau thickets':ORE_BK,'wajaom woodlands':ORE_BK,'eastern altepa desert':ORE_B,'meriphataud mountains':ORE_B,
      'bibiki bay':BONES,'buburimu peninsula':BONES,'sauromugue champaign':BONES,'tahrongi canyon':BONES,'valkurm dunes':BONES,'western altepa desert':BONES,
      "carpenters' landing":LOGS,'jugner forest':LOGS,'sanctuary of zitah':LOGS,'yhoator jungle':LOGS,'yuhtunga jungle':LOGS,
      'east ronfaure':CRYS,'west ronfaure':CRYS,'east sarutabaruta':CRYS,'west sarutabaruta':CRYS,'north gustaberg':CRYS,'south gustaberg':CRYS,'pashhow marshlands':CRYS,
      'konschtat highlands':FEATH,'batallia downs':GINS,'la theine plateau':GINS,'rolanberry fields':SHROOM
    },
    burrow:{
      'meriphataud mountains':['Iron Ore','Kopparnickel Ore','Silver Ore','Mythril Ore'],
      'batallia downs':COINS,'rolanberry fields':COINS,'sauromugue champaign':COINS,'tahrongi canyon':COINS,'sanctuary of zitah':COINS,
      'bibiki bay':FEATH,'buburimu peninsula':FEATH,'valkurm dunes':FEATH,'western altepa desert':FEATH,
      'bhaflau thickets':LOGS,'wajaom woodlands':LOGS,
      "carpenters' landing":CRYS,'jugner forest':CRYS,'konschtat highlands':CRYS,
      'eastern altepa desert':SEEDS,'pashhow marshlands':GINS,
      'east ronfaure':GREENS,'west ronfaure':GREENS,'east sarutabaruta':GREENS,'west sarutabaruta':GREENS,'la theine plateau':GREENS,'north gustaberg':GREENS,'south gustaberg':GREENS,
      'yhoator jungle':SHROOM,'yuhtunga jungle':SHROOM
    }
  };
})();
CHOCO.digZoneKey=function(name){return String(name||'').toLowerCase().replace(/^the /,'').replace(/['\u2019]/g,'');};
CHOCO.digAbilityItems=function(ability,zoneName){
  var t=CHOCO.DIG_ABILITY_TABLES[ability];if(!t)return null;
  var k=CHOCO.digZoneKey(zoneName);
  for(var z in t){if(CHOCO.digZoneKey(z)===k)return t[z];}
  return null;
};

// ══════════════════════════════════════════
// Planner: priority targets, greedy day-by-day plan (expected values)
// ══════════════════════════════════════════
// Each day it picks the care plan (and optional carrots) that best closes the gaps to your targets,
// weighting stats by priority (1st x8, 2nd x4, 3rd x2, 4th x1) and penalising drops below a target.
// Rules it follows: care_plan.lua (success roll, poor-day halving, no plan drops from day 64,
// 639 cap) and constants.lua validFoods (carrots move 2 points per arrow, food drops still apply after 64).
CHOCO.STATS=['str','end','dis','rec'];
CHOCO.PRESETS={
  digger:{name:'Digger mount: Bore + Burrow, speed, ride time',targets:{str:224,end:224,dis:160,rec:0},priority:['dis','str','end','rec'],
    note:'DSC to Impressive (160) first so Bore can be learned, then Strength and Endurance to First-class. Learn Bore (long walk, Pulonono) and Burrow (regular walk, Zopago) once DSC is there.'},
  speed:{name:'Fast mount',targets:{str:224,end:224,dis:64,rec:0},priority:['str','end','dis','rec'],
    note:'Strength then Endurance to First-class. DSC 64 is enough for Gallop and Burrow.'},
  breeder:{name:'Breeder',targets:{dis:224,rec:224,str:128,end:0},priority:['rec','dis','str','end'],
    note:'Receptivity raises chick ability inheritance and walk meetings; Discernment learns stories.'},
  custom:{name:'Custom',targets:{str:0,end:0,dis:0,rec:0},priority:['str','end','dis','rec'],note:''}
};
CHOCO.FOOD_STAT={vomp:[1,1,-1,-1],zegham:[-1,-1,1,1]};
CHOCO.applyStat=function(state,f,ch){
  if(ch>0)ch=CHOCO.capChange(state,ch);
  state[f]=CHOCO.clamp(state[f]+ch,0,255);
};
CHOCO.planScore=function(state,changes,targets,weights){
  var total=state.str+state.end+state.dis+state.rec,sc=0;
  for(var i=0;i<4;i++){
    var f=CHOCO.STATS[i],g=changes[f]||0,t=targets[f]||0,w=weights[f]||0;
    if(g>0){
      var room=Math.max(0,CHOCO.STAT_GROWTH_CAP-total);
      var need=Math.max(0,t-state[f]);
      sc+=w*Math.min(g,need,room);
      if(need<=0)sc-=(room<80?0.6:0.05)*g;   // spends cap on a stat you don't need
    }else if(g<0){
      var loss=-g,margin=state[f]-t;
      if(t>0&&margin-loss<0)sc-=w*Math.min(loss,loss-Math.max(margin,0));
      else sc-=0.03*w*loss;
    }
  }
  return sc;
};
CHOCO.plan=function(opt){
  opt=opt||{};
  var targets=opt.targets||{str:0,end:0,dis:0,rec:0};
  var pri=opt.priority||CHOCO.STATS;var mult=[8,4,2,1];var weights={};
  for(var i=0;i<pri.length;i++)weights[pri[i]]=targets[pri[i]]>0?mult[i]:0;
  var st=opt.start||{};
  var state={str:st.str||0,end:st.end||0,dis:st.dis||0,rec:st.rec||0,aff:st.aff!=null?st.aff:128,ene:100};
  var startDay=Math.max(0,Math.min(128,opt.startDay||0));
  var carrots=opt.carrots!=null?opt.carrots:2, feed=opt.feed||'auto', greensAff=opt.greensAff!=null?opt.greensAff:8;
  var days=[],totalGil=0,reached={};
  for(var day=startDay;day<=128;day++){
    var stage=CHOCO.stageAt(day);
    var avail=stage.id===0?[CHOCO.PLANS[0]]:CHOCO.availPlans(stage.id);
    // opt.force(day) -> plan id pins a day's plan (e.g. a cheap plan while hunting a story on long walks).
    var forced=opt.force?opt.force(day):null;
    if(forced!=null)avail=[CHOCO.PLANS[forced]];
    var best=null,bestSc=-1e9,bestEv=null;
    for(var k=0;k<avail.length;k++){
      var p=avail[k],ev=CHOCO.expectedDay(state,p,day);
      var sc=CHOCO.planScore(state,ev,targets,weights);
      if(CHOCO.affRank(state.aff)<5)sc+=0.15*ev.aff;          // keep affection up: it drives success
      sc+=(ev.gil||0)/20000;                                   // tie-break toward paid plans
      if(p.id===1)sc-=1;                                        // Resting: Sleeping condition, last resort
      if(sc>bestSc){bestSc=sc;best=p;bestEv=ev;}
    }
    // No plan runs on the trade day: a new bird's first rollover is day 1 (choco_data.lua last_update_age = 1).
    if(day===0&&startDay===0){bestEv={str:0,end:0,dis:0,rec:0,aff:0,ene:100,gil:0,success:100};}
    for(var i2=0;i2<4;i2++){var f=CHOCO.STATS[i2];CHOCO.applyStat(state,f,bestEv[f]);}
    // Carrots (food drops apply at any age)
    var food=null;
    // opt.feedAt(day) -> 'zegham' | 'vomp' | 'auto' | 'none' overrides the feed for one day (High Roller: Zegham daily).
    var fd=(opt.feedAt&&opt.feedAt(day))||feed;
    if(carrots>0&&stage.id>0){
      var cand=fd==='auto'?['vomp','zegham']:(fd==='none'?[]:[fd]);var fsc=0;
      for(var c=0;c<cand.length;c++){
        var ch={};for(var j=0;j<4;j++)ch[CHOCO.STATS[j]]=CHOCO.FOOD_STAT[cand[c]][j]*CHOCO.STAT_PER_FOOD_ARROW*carrots;
        var s2=CHOCO.planScore(state,ch,targets,weights);
        if(fd!=='auto'||s2>fsc){if(fd!=='auto'||s2>0){fsc=s2;food=cand[c];}}
      }
      if(food){for(var j2=0;j2<4;j2++)CHOCO.applyStat(state,CHOCO.STATS[j2],CHOCO.FOOD_STAT[food][j2]*CHOCO.STAT_PER_FOOD_ARROW*carrots);}
    }
    state.aff=CHOCO.clamp(state.aff+bestEv.aff+greensAff+(food?8*carrots:0),0,255);
    state.ene=Math.round(bestEv.ene);
    totalGil+=bestEv.gil||0;
    var snap={};for(var j3=0;j3<4;j3++){var f3=CHOCO.STATS[j3];snap[f3]=Math.round(state[f3]);if(targets[f3]>0&&reached[f3]==null&&state[f3]>=targets[f3])reached[f3]=day;}
    snap.aff=Math.round(state.aff);snap.ene=state.ene;
    days.push({day:day,stage:stage,plan:best,food:food,success:Math.round(bestEv.success),stats:snap,earned:totalGil});
  }
  var fin={};for(var j4=0;j4<4;j4++)fin[CHOCO.STATS[j4]]=Math.round(state[CHOCO.STATS[j4]]);fin.aff=Math.round(state.aff);
  var tsum=0;for(var j5=0;j5<4;j5++)tsum+=targets[CHOCO.STATS[j5]]||0;
  return {days:days,finalStats:fin,totalGil:totalGil,reached:reached,targetSum:tsum,feasible:tsum<=CHOCO.STAT_GROWTH_CAP};
};
