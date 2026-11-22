(function (root) {
  const authored={id:'author',title:'Team-authored synthetic scenario',detail:'All people, events, statements and annotations are fictional. Not an agency incident, recorded transcript, or model output.',url:''};
  const claim=(event,property,value)=>({event,property,value});
  const riversideMeta={
    status:'Active — Demonstration',
    assignedInvestigators:['Investigator 01 (fictional)'],
    participants:['Witness A','Witness B','Witness C','Interviewer 01','Investigator 01'],
    createdAt:'2026-11-22T08:12:00.000Z',updatedAt:'2026-11-22T10:15:00.000Z',
    evidence:[
      {id:'SOURCE-001',displayName:'Witness A Interview',filename:'riverside-witness-a.synthetic.mp4',sourceType:'Synthetic video interview',fileType:'video/mp4',size:18432000,uploadedBy:'Investigator 01',uploadedAt:'2026-11-22T08:18:00.000Z',sha256:'synthetic-source-001',status:'Registered',processing:'Transcript available',relatedStatements:['witness-a']},
      {id:'SOURCE-002',displayName:'Witness B Interview',filename:'riverside-witness-b.synthetic.mp4',sourceType:'Synthetic video interview',fileType:'video/mp4',size:17203200,uploadedBy:'Investigator 01',uploadedAt:'2026-11-22T08:22:00.000Z',sha256:'synthetic-source-002',status:'Registered',processing:'Transcript available',relatedStatements:['witness-b']},
      {id:'SOURCE-003',displayName:'Witness C Written Statement',filename:'riverside-witness-c.synthetic.txt',sourceType:'Synthetic written statement',fileType:'text/plain',size:1840,uploadedBy:'Investigator 01',uploadedAt:'2026-11-22T08:27:00.000Z',sha256:'synthetic-source-003',status:'Registered',processing:'Manually reviewed',relatedStatements:['witness-c']},
      {id:'SOURCE-004',displayName:'Investigator Notes',filename:'riverside-investigator-notes.synthetic.pdf',sourceType:'Synthetic investigator notes',fileType:'application/pdf',size:9240,uploadedBy:'Investigator 01',uploadedAt:'2026-11-22T08:31:00.000Z',sha256:'synthetic-source-004',status:'Registered',processing:'Not processed',relatedStatements:['investigator-notes']},
      {id:'SOURCE-005',displayName:'Supplemental Interview Notes',filename:'riverside-supplemental-notes.synthetic.docx',sourceType:'Synthetic supporting document',fileType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',size:6400,uploadedBy:'Investigator 01',uploadedAt:'2026-11-22T08:35:00.000Z',sha256:'synthetic-source-005',status:'Registered',processing:'Not processed',relatedStatements:[]}
    ],
    events:[
      {id:'event-arrival-a',description:'Reported arrival',reportedTime:'8:00 PM',precision:'Approximate',sourceId:'SOURCE-001',statementId:'witness-a',segmentIndex:1,category:'Arrival'},
      {id:'event-arrival-b',description:'Reported arrival',reportedTime:'8:30 PM',precision:'Approximate',sourceId:'SOURCE-002',statementId:'witness-b',segmentIndex:1,category:'Arrival'},
      {id:'event-arrival-c',description:'Reported arrival later that evening',reportedTime:'Unknown',precision:'Unknown',sourceId:'SOURCE-003',statementId:'witness-c',segmentIndex:0,category:'Arrival'},
      {id:'event-departure-a',description:'Vehicle reportedly leaves shortly after arrival',reportedTime:'Shortly afterward',precision:'Relative',sourceId:'SOURCE-001',statementId:'witness-a',segmentIndex:3,category:'Departure'},
      {id:'event-departure-b',description:'Vehicle reportedly leaves',reportedTime:'8:45 PM',precision:'Approximate',sourceId:'SOURCE-002',statementId:'witness-b',segmentIndex:3,category:'Departure'}
    ],
    coverageTopics:['Arrival time','Vehicle location','Vehicle description','Number of people','Departure time','Event sequence'],
    relationships:[
      ['participant:witness-a','statement:witness-a','gave account'],['participant:witness-b','statement:witness-b','gave account'],['participant:witness-c','statement:witness-c','gave written account'],
      ['statement:witness-a','source:SOURCE-001','is supported by'],['statement:witness-b','source:SOURCE-002','is supported by'],['statement:witness-c','source:SOURCE-003','is supported by'],
      ['statement:witness-a','event:event-arrival-a','reports'],['statement:witness-b','event:event-arrival-b','reports'],['statement:witness-c','event:event-arrival-c','reports'],
      ['event:event-arrival-a','finding:0','relates to'],['event:event-arrival-b','finding:0','relates to'],['statement:witness-a','finding:1','supports'],['statement:witness-b','finding:1','supports'],
      ['statement:witness-a','finding:2','supports'],['statement:witness-b','finding:2','supports'],['statement:witness-a','finding:3','supports'],['statement:witness-b','finding:3','supports'],['statement:witness-c','finding:4','supports']
    ]
  };
  const cases=[
    {id:'riverside-incident',title:'Riverside Incident',kind:'Synthetic case',summary:'A fictional Riverside Incident with witness interviews, a written account, investigator notes and five source-linked review findings.',meta:riversideMeta,sources:[
      {id:'SOURCE-001',title:'Witness A Interview',detail:'Synthetic video interview fixture. Transcript is manually authored for demonstration; no recording is bundled.',url:''},
      {id:'SOURCE-002',title:'Witness B Interview',detail:'Synthetic video interview fixture. Transcript is manually authored for demonstration; no recording is bundled.',url:''},
      {id:'SOURCE-003',title:'Witness C Written Statement',detail:'Synthetic written statement. All persons, places and events are fictional.',url:''},
      {id:'SOURCE-004',title:'Investigator Notes',detail:'Synthetic investigator notes describing open context questions.',url:''},
      {id:'SOURCE-005',title:'Supplemental Interview Notes',detail:'Synthetic supporting document reserved for later review.',url:''}
    ],statements:[
      {id:'witness-a',label:'Witness A Interview',speaker:'Witness A (fictional)',type:'Synthetic transcript',sourceId:'SOURCE-001',segments:[
        {start:0,end:10,cue:'00:00',text:'Interviewer: Please describe what happened.',claims:[]},
        {start:18,end:32,cue:'00:18',text:'I arrived at approximately 8:00 PM.',claims:[claim('riverside arrival','arrival time','approximately 8:00 PM')]},
        {start:42,end:58,cue:'00:42',text:'I saw a dark-colored vehicle near the parking lot.',claims:[claim('vehicle observation','vehicle description','dark-colored'),claim('vehicle observation','location','parking lot')]},
        {start:65,end:82,cue:'01:05',text:'I remember seeing two people standing near the entrance.',claims:[claim('people observed','number of people','2')]},
        {start:98,end:116,cue:'01:38',text:'The vehicle left shortly after I arrived.',claims:[claim('vehicle departure','departure time','shortly after arrival')]},
        {start:125,end:142,cue:'02:05',text:'I did not see what happened before I arrived.',claims:[]}
      ]},
      {id:'witness-b',label:'Witness B Interview',speaker:'Witness B (fictional)',type:'Synthetic transcript',sourceId:'SOURCE-002',segments:[
        {start:0,end:9,cue:'00:00',text:'Interviewer: Tell me what you remember.',claims:[]},
        {start:22,end:36,cue:'00:22',text:'I arrived at around 8:30 PM.',claims:[claim('riverside arrival','arrival time','around 8:30 PM')]},
        {start:51,end:67,cue:'00:51',text:'There was a vehicle near the entrance.',claims:[claim('vehicle observation','location','entrance')]},
        {start:74,end:92,cue:'01:14',text:'I remember seeing three people in that area.',claims:[claim('people observed','number of people','3')]},
        {start:112,end:130,cue:'01:52',text:'The vehicle left around 8:45 PM.',claims:[claim('vehicle departure','departure time','around 8:45 PM')]},
        {start:140,end:157,cue:'02:20',text:'I did not see who arrived first.',claims:[]}
      ]},
      {id:'witness-c',label:'Witness C Written Statement',speaker:'Witness C (fictional)',type:'Synthetic written statement',sourceId:'SOURCE-003',segments:[
        {start:0,cue:'Document paragraph 1',text:'I reached the location later that evening. I remember a vehicle near the entrance, but I cannot recall its color. I noticed several people nearby. I did not record an exact arrival time.',claims:[claim('vehicle observation','vehicle description','color not recalled'),claim('riverside arrival','arrival time','exact time not recorded')]}
      ]},
      {id:'investigator-notes',label:'Investigator Notes',speaker:'Investigator 01 (fictional)',type:'Synthetic investigator notes',sourceId:'SOURCE-004',segments:[{start:0,cue:'Note 1',text:'Initial review identifies differing descriptions of arrival times, number of people, and vehicle location. Additional source context may be required.',claims:[]}]}
    ]},
    {id:'arrival',title:'The warehouse arrival',kind:'Synthetic case',summary:'Three accounts describe the same arrival. One time differs. A controlled test of source-linked structured-claim comparison.',sources:[authored],statements:[
      {id:'witness-a',label:'Witness statement',speaker:'Witness A (fictional)',type:'Authored transcript',sourceId:'author',segments:[{start:12,cue:'00:12',text:'The vehicle arrived at 21:00. It stopped beside the warehouse entrance.',claims:[claim('vehicle arrival','time','21:00'),claim('vehicle arrival','location','warehouse entrance')]},{start:24,cue:'00:24',text:'The vehicle was blue. I saw two people step out.',claims:[claim('vehicle arrival','vehicle color','blue'),claim('vehicle arrival','occupants','2')]}]},
      {id:'witness-b',label:'Follow-up statement',speaker:'Witness B (fictional)',type:'Authored transcript',sourceId:'author',segments:[{start:8,cue:'00:08',text:'The vehicle arrived at 21:30. It stopped beside the warehouse entrance.',claims:[claim('vehicle arrival','time','21:30'),claim('vehicle arrival','location','warehouse entrance')]},{start:19,cue:'00:19',text:'It was a blue vehicle. Two people were inside.',claims:[claim('vehicle arrival','vehicle color','blue'),claim('vehicle arrival','occupants','2')]}]},
      {id:'note-c',label:'Interview notes',speaker:'Interviewer C (fictional)',type:'Authored written statement',sourceId:'author',segments:[{start:0,cue:'Written note 1',text:'The vehicle was blue and stopped beside the warehouse entrance. No arrival time was recorded.',claims:[claim('vehicle arrival','vehicle color','blue'),claim('vehicle arrival','location','warehouse entrance')]}]}
    ]},
    {id:'apollo',title:'Apollo 11 · the landing sequence',kind:'Public transcript',summary:'Three short NASA journal excerpts preserve the landing sequence. A non-criminal public-source control: different events are not contradictions.',sources:[{id:'nasa',title:'NASA Apollo Lunar Surface Journal · The First Lunar Landing',detail:'Public NASA-hosted journal, retrieved November 22, 2026. Short attributed transcript excerpts at MET 102:45:40, 102:45:44 and 102:45:58. Mission elapsed times are not audio file offsets. Journal commentary and third-party media are not redistributed.',url:'https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.landing.html'}],statements:[
      {id:'contact',label:'Contact indication',speaker:'Buzz Aldrin',type:'Public transcript excerpt',sourceId:'nasa',segments:[{start:0,cue:'MET 102:45:40',text:'Contact Light.',claims:[claim('contact indication','mission elapsed time','102:45:40')]}]},
      {id:'engine',label:'Engine stop',speaker:'Buzz Aldrin',type:'Public transcript excerpt',sourceId:'nasa',segments:[{start:0,cue:'MET 102:45:44',text:'Okay. Engine Stop.',claims:[claim('engine stop','mission elapsed time','102:45:44')]}]},
      {id:'landed',label:'Landing report',speaker:'Neil Armstrong',type:'Public transcript excerpt',sourceId:'nasa',segments:[{start:0,cue:'MET 102:45:58',text:'Houston, Tranquility Base here. The Eagle has landed.',claims:[claim('landing report','mission elapsed time','102:45:58')]}]}
    ]},
    {id:'gate',title:'The service gate',kind:'Synthetic case',summary:'Two accounts disagree on the gate state. A third leaves it unknown: missing information is not treated as a conflict.',sources:[authored],statements:[
      {id:'gate-a',label:'Initial account',speaker:'Witness A (fictional)',type:'Authored transcript',sourceId:'author',segments:[{start:14,cue:'00:14',text:'When the delivery arrived, the service gate was open.',claims:[claim('delivery arrival','service gate state','open')]}]},
      {id:'gate-b',label:'Second account',speaker:'Witness B (fictional)',type:'Authored transcript',sourceId:'author',segments:[{start:22,cue:'00:22',text:'When the delivery arrived, the service gate was closed.',claims:[claim('delivery arrival','service gate state','closed')]}]},
      {id:'gate-c',label:'Written recollection',speaker:'Witness C (fictional)',type:'Authored written statement',sourceId:'author',segments:[{start:0,cue:'Written note 1',text:'I did not see whether the service gate was open or closed.',claims:[]}]}
    ]}
  ];
  if(typeof module!=='undefined'&&module.exports) module.exports=cases.slice(1); else { root.TRUSTORY_CASES=[...cases.slice(1),cases[0]]; root.TRUSTORY_CASE_METADATA={riverside:riversideMeta}; }
})(typeof window==='undefined'?{}:window);
