-- NSU Capability Mapping seed — full set of provisions
-- Columns map to: section=Capability, name=Provision, source_doc=Evidence Type, body=Status + notes
-- Generated from NSU_Policy_and_Interview_Master_Spreadsheet - Policy_Mapping.csv (updated)
--
-- SAFE RE-SEED: clears dependent rows that would block DELETE on policies.
-- WARNING: this removes existing requests / votes / awareness answers so the
-- policy catalogue can be fully replaced. Run only when you want a clean slate.

-- 1) Clear dependent data (order matters for FKs without ON DELETE CASCADE)
delete from public.response_explanations;
delete from public.responses;
delete from public.request_questions;
delete from public.audit_log;
delete from public.requests;
delete from public.policy_awareness;   -- cascade would handle this, but be explicit
delete from public.policy_versions;
delete from public.policies;

-- 2) Insert the full updated catalogue
insert into public.policies(code,name,source_doc,section,body) values
('CAP001','Academic accommodation and alternative assessment arrangements','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Academic accommodation and alternative assessment arrangements'),
('CAP002','Academic advising standards, responsibilities and service expectations','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Academic advising standards, responsibilities and service expectations'),
('CAP003','Academic appeals concerning grades, assessment and progression','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Academic appeals concerning grades, assessment and progression'),
('CAP004','Academic calendar (semester and trimester systems)','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Academic calendar (semester and trimester systems)'),
('CAP005','Academic calendar disruption, make-up classes and continuity arrangements','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Academic calendar disruption, make-up classes and continuity arrangements'),
('CAP006','Academic governance structure, authority and delegated academic decision-making','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Academic governance structure, authority and delegated academic decision-making'),
('CAP007','Academic programme suspension, teach-out and student transition arrangements','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Academic programme suspension, teach-out and student transition arrangements'),
('CAP008','Add, drop and withdrawal deadlines','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Add, drop and withdrawal deadlines'),
('CAP009','Admission test requirement or waiver','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Admission test requirement or waiver'),
('CAP010','Assessment moderation, external examination and quality assurance','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Assessment moderation, external examination and quality assurance'),
('CAP011','Assigned faculty advisor','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Assigned faculty advisor'),
('CAP012','Change of degree programme','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Change of degree programme'),
('CAP013','Course exclusion after 80% of credits','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Course exclusion after 80% of credits'),
('CAP014','Course load, full-time/part-time status and class standing','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Course load, full-time/part-time status and class standing'),
('CAP015','Course retake (three times, fourth needs Vice-Chancellor approval)','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Course retake (three times, fourth needs Vice-Chancellor approval)'),
('CAP016','Course syllabus, learning outcomes and assessment-design requirements','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Course syllabus, learning outcomes and assessment-design requirements'),
('CAP017','Credit transfer rules (C or above, equivalence set by programme directors and chairs)','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Credit transfer rules (C or above, equivalence set by programme directors and chairs)'),
('CAP018','Degree completion deadlines','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Degree completion deadlines'),
('CAP019','Dismissal (''exclusion'') and bar on readmission or fresh start','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Dismissal (''exclusion'') and bar on readmission or fresh start'),
('CAP020','English medium of instruction and remedial English','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: English medium of instruction and remedial English'),
('CAP021','Examination integrity, invigilation and academic examination procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Examination integrity, invigilation and academic examination procedures'),
('CAP022','Final examination scheduling by the Controller of Examinations','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Final examination scheduling by the Controller of Examinations'),
('CAP023','GPA and class equivalence','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: GPA and class equivalence'),
('CAP024','Grade change limited to posting or calculation errors','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Grade change limited to posting or calculation errors'),
('CAP025','Graduation eligibility, degree audit and award-conferral procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Graduation eligibility, degree audit and award-conferral procedures'),
('CAP026','Incomplete (I) grade procedure','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Incomplete (I) grade procedure'),
('CAP027','Internship requirement','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Internship requirement'),
('CAP028','Letter grades and grade points','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Letter grades and grade points'),
('CAP029','Parent undertaking for probationers','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Parent undertaking for probationers'),
('CAP030','Pre-registration advising appointments','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Pre-registration advising appointments'),
('CAP031','Probation advising rules','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Probation advising rules'),
('CAP032','Probation below CGPA 2.00 with three terms to recover','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Probation below CGPA 2.00 with three terms to recover'),
('CAP033','Programme and curriculum approval, review and periodic re-accreditation','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Programme and curriculum approval, review and periodic re-accreditation'),
('CAP034','Readmission and progress rules (100-level courses, ENG105)','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Readmission and progress rules (100-level courses, ENG105)'),
('CAP035','Recognition of prior learning and advanced standing','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Recognition of prior learning and advanced standing'),
('CAP036','Student attendance, class participation and engagement requirements','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Student attendance, class participation and engagement requirements'),
('CAP037','Study abroad, exchange and visiting-student academic arrangements','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Study abroad, exchange and visiting-student academic arrangements'),
('CAP038','Teaching quality evaluation and student feedback procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Teaching quality evaluation and student feedback procedures'),
('CAP039','Standalone academic-freedom policy','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Standalone academic-freedom policy'),
('CAP040','Curriculum-wide ethics coursework','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','1. Academic affairs','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 1. Academic affairs

Provision: Curriculum-wide ethics coursework'),
('CAP041','Generative-AI disclosure rule','Official NSU webpage, service, facility or procedure','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Generative-AI disclosure rule'),
('CAP042','Hardship exception for late withdrawal, approved by the Chair','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Hardship exception for late withdrawal, approved by the Chair'),
('CAP043','Transfer admission eligibility (minimum 2.0 GPA, official transcripts)','Primary policy / official policy document','1. Academic affairs','Status: Existing

This provision is documented and in force.

Capability area: 1. Academic affairs

Provision: Transfer admission eligibility (minimum 2.0 GPA, official transcripts)'),
('CAP044','After-hours campus access and authorization procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: After-hours campus access and authorization procedures'),
('CAP045','Building, laboratory and restricted-area access control','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Building, laboratory and restricted-area access control'),
('CAP046','Campus security governance, security responsibilities and incident command','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Campus security governance, security responsibilities and incident command'),
('CAP047','Daily proctorial surveillance rounds','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','2. Campus Safety, Security & Emergency Management','Status: Existing

This provision is documented and in force.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Daily proctorial surveillance rounds'),
('CAP048','Earthquake, severe weather and other disaster preparedness and response','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Earthquake, severe weather and other disaster preparedness and response'),
('CAP049','Emergency preparedness, evacuation and campus-wide emergency communication','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Emergency preparedness, evacuation and campus-wide emergency communication'),
('CAP050','Fire prevention, fire safety inspections, drills and evacuation procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Fire prevention, fire safety inspections, drills and evacuation procedures'),
('CAP051','First-response coordination and emergency access for responders','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: First-response coordination and emergency access for responders'),
('CAP052','Incident reporting, security incident records and post-incident review','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Incident reporting, security incident records and post-incident review'),
('CAP053','Lighting, physical-security risk assessment and unsafe-area reporting','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Lighting, physical-security risk assessment and unsafe-area reporting'),
('CAP054','Missing-person and welfare-check response procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Missing-person and welfare-check response procedures'),
('CAP055','Parking permit system','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','2. Campus Safety, Security & Emergency Management','Status: Existing

This provision is documented and in force.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Parking permit system'),
('CAP056','Protection of personal property and procedures for lost property','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Protection of personal property and procedures for lost property'),
('CAP057','RFID ID card for campus entry','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','2. Campus Safety, Security & Emergency Management','Status: Existing

This provision is documented and in force.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: RFID ID card for campus entry'),
('CAP058','Rules restricting access and overnight stay','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','2. Campus Safety, Security & Emergency Management','Status: Existing

This provision is documented and in force.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Rules restricting access and overnight stay'),
('CAP059','Safe transportation, traffic management and pedestrian safety on campus','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Safe transportation, traffic management and pedestrian safety on campus'),
('CAP060','Safety requirements for campus events, gatherings and large assemblies','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Safety requirements for campus events, gatherings and large assemblies'),
('CAP061','Security checks of persons and bags, and security hotline','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','2. Campus Safety, Security & Emergency Management','Status: Existing

This provision is documented and in force.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Security checks of persons and bags, and security hotline'),
('CAP062','Security team and CCTV','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','2. Campus Safety, Security & Emergency Management','Status: Existing

This provision is documented and in force.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Security team and CCTV'),
('CAP063','Stated right or guarantee of free movement','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Stated right or guarantee of free movement'),
('CAP064','University liability for students'' belongings','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: University liability for students'' belongings'),
('CAP065','Visitor registration, contractor access and temporary campus credentials','Recommended university provision; not identified in the reviewed NSU capability mapping','2. Campus Safety, Security & Emergency Management','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 2. Campus Safety, Security & Emergency Management

Provision: Visitor registration, contractor access and temporary campus credentials'),
('CAP066','Academic misconduct and examination offences: disciplinary consequences','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Academic misconduct and examination offences: disciplinary consequences'),
('CAP067','Ban on weapons and explosives','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Ban on weapons and explosives'),
('CAP068','Classification and definitions of student misconduct and prohibited conduct','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Classification and definitions of student misconduct and prohibited conduct'),
('CAP069','Consistency, proportionality and periodic review of disciplinary regulations','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Consistency, proportionality and periodic review of disciplinary regulations'),
('CAP070','Disciplinary appeal grounds, deadlines and independent review','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Disciplinary appeal grounds, deadlines and independent review'),
('CAP071','Disciplinary Committee invoked by written report of an offence or grievance','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Disciplinary Committee invoked by written report of an offence or grievance'),
('CAP072','Disciplinary hearing procedure and right to present evidence and witnesses','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Disciplinary hearing procedure and right to present evidence and witnesses'),
('CAP073','Disciplinary record confidentiality, retention and expungement','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Disciplinary record confidentiality, retention and expungement'),
('CAP074','Discipline framed as guidance and rehabilitation','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Discipline framed as guidance and rehabilitation'),
('CAP075','Discrimination, hate conduct and retaliation as disciplinary offences','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Discrimination, hate conduct and retaliation as disciplinary offences'),
('CAP076','Harassment, bullying, cyber-bullying, stalking and intimidation as misconduct','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Harassment, bullying, cyber-bullying, stalking and intimidation as misconduct'),
('CAP077','Hearing with right to present evidence and witnesses','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Hearing with right to present evidence and witnesses'),
('CAP078','Impartial investigation, conflict-of-interest controls and standard of proof','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Impartial investigation, conflict-of-interest controls and standard of proof'),
('CAP079','Interim protective measures and risk-based restrictions during proceedings','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Interim protective measures and risk-based restrictions during proceedings'),
('CAP080','Intimidation and threats, including by electronic message','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Intimidation and threats, including by electronic message'),
('CAP081','Investigation workflows by status of accused (student/staff/faculty)','Primary policy / official policy document; Official NSU webpage, service, facility or procedure; Secondary research only (not sufficient alone for verified policy claims)','3. Disciplinary Rules & Regulations','Status: Partial

This provision is only partially documented or supported by limited evidence.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Investigation workflows by status of accused (student/staff/faculty)'),
('CAP082','Misconduct in laboratories, research facilities and clinical or field settings','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Misconduct in laboratories, research facilities and clinical or field settings'),
('CAP083','Notice of allegations, disclosure of evidence and response opportunities','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Notice of allegations, disclosure of evidence and response opportunities'),
('CAP084','Penalty reduction where justifying factors exist','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Penalty reduction where justifying factors exist'),
('CAP085','Physical abuse offence','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Physical abuse offence'),
('CAP086','Property damage and destruction offences','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Property damage and destruction offences'),
('CAP087','Proportionate sanctions, mitigating factors and aggravating factors','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Proportionate sanctions, mitigating factors and aggravating factors'),
('CAP088','Provisions against bullying, cyber-bullying and stalking','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Provisions against bullying, cyber-bullying and stalking'),
('CAP089','Published offence definitions and sanctions schedule','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Published offence definitions and sanctions schedule'),
('CAP090','Restorative, educational and rehabilitative disciplinary measures','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Restorative, educational and rehabilitative disciplinary measures'),
('CAP091','Review of Disciplinary Committee decisions','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Review of Disciplinary Committee decisions'),
('CAP092','Sexual harassment as a Code of Conduct offence with sanctions','Primary policy / official policy document; Official NSU webpage, service, facility or procedure; Secondary research only (not sufficient alone for verified policy claims)','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Sexual harassment as a Code of Conduct offence with sanctions'),
('CAP093','Staff and faculty disciplinary standards and misconduct procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Staff and faculty disciplinary standards and misconduct procedures'),
('CAP094','Substance-related misconduct and prohibited conduct on university premises','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Substance-related misconduct and prohibited conduct on university premises'),
('CAP095','Theft and misappropriation offences with restitution','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Theft and misappropriation offences with restitution'),
('CAP096','Theft, fraud, misappropriation, vandalism and property damage as misconduct','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Theft, fraud, misappropriation, vandalism and property damage as misconduct'),
('CAP097','University-wide code of conduct and disciplinary jurisdiction','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: University-wide code of conduct and disciplinary jurisdiction'),
('CAP098','Violence, threats, weapons, explosives and physical abuse as misconduct','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Violence, threats, weapons, explosives and physical abuse as misconduct'),
('CAP099','Written notice of charges to student and guardian','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Written notice of charges to student and guardian'),
('CAP100','Written reasoned disciplinary decisions and notification requirements','Recommended university provision; not identified in the reviewed NSU capability mapping','3. Disciplinary Rules & Regulations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Written reasoned disciplinary decisions and notification requirements'),
('CAP101','Written report of the decision','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Written report of the decision'),
('CAP102','Intolerance offence (gender, race, religion, class, political affiliation, caste, status)','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Intolerance offence (gender, race, religion, class, political affiliation, caste, status)'),
('CAP103','Rules restricting disruption and solicitation','Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Rules restricting disruption and solicitation'),
('CAP104','Alcohol and drug prohibition','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Alcohol and drug prohibition'),
('CAP105','Academic honesty and misconduct rules','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','3. Disciplinary Rules & Regulations','Status: Existing

This provision is documented and in force.

Capability area: 3. Disciplinary Rules & Regulations

Provision: Academic honesty and misconduct rules'),
('CAP106','Animal welfare, humane treatment and responsible interaction with campus animals','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Animal welfare, humane treatment and responsible interaction with campus animals'),
('CAP107','Campus biodiversity, tree protection and native planting programme','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Campus biodiversity, tree protection and native planting programme'),
('CAP108','Campus energy efficiency, renewable energy and emissions reduction','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Campus energy efficiency, renewable energy and emissions reduction'),
('CAP109','Campus environmental or green policy','Official NSU webpage, service, facility or procedure','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Campus environmental or green policy'),
('CAP110','Campus wildlife or plant conservation programme','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Campus wildlife or plant conservation programme'),
('CAP111','Center for Social Impact and Sustainability (CSIS) and SDG commitment','Official NSU webpage, service, facility or procedure','4. Environmental Sustainability & Animal Welfare','Status: Existing

This provision is documented and in force.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Center for Social Impact and Sustainability (CSIS) and SDG commitment'),
('CAP112','Civil Engineering Club activities on green construction, resilient infrastructure and resource efficiency','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Civil Engineering Club activities on green construction, resilient infrastructure and resource efficiency'),
('CAP113','Civil Engineering Club environmental outreach, community engagement and reporting','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Civil Engineering Club environmental outreach, community engagement and reporting'),
('CAP114','Civil Engineering Club event, procurement and project waste-management requirements','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Civil Engineering Club event, procurement and project waste-management requirements'),
('CAP115','Civil Engineering Club sustainability charter and environmental responsibilities','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Civil Engineering Club sustainability charter and environmental responsibilities'),
('CAP116','Civil Engineering Club sustainable engineering projects and campus initiatives','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Civil Engineering Club sustainable engineering projects and campus initiatives'),
('CAP117','Dedicated sustainability office','Official NSU webpage, service, facility or procedure','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Dedicated sustainability office'),
('CAP118','Environmental impact assessment for campus development and major projects','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Environmental impact assessment for campus development and major projects'),
('CAP119','Environmental monitoring, reporting and sustainability performance indicators','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Environmental monitoring, reporting and sustainability performance indicators'),
('CAP120','Green building, sustainable construction and campus infrastructure standards','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Green building, sustainable construction and campus infrastructure standards'),
('CAP121','NSU Sustainability Report 2025-2026','Official NSU webpage, service, facility or procedure','4. Environmental Sustainability & Animal Welfare','Status: Partial

This provision is only partially documented or supported by limited evidence.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: NSU Sustainability Report 2025-2026'),
('CAP122','Prohibition of cruelty to animals','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','4. Environmental Sustainability & Animal Welfare','Status: Existing

This provision is documented and in force.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Prohibition of cruelty to animals'),
('CAP123','Responsible management of campus trees, habitats and wildlife','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Responsible management of campus trees, habitats and wildlife'),
('CAP124','Single-use plastic reduction and sustainable procurement','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Single-use plastic reduction and sustainable procurement'),
('CAP125','Sustainability education, awareness campaigns and student participation','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Sustainability education, awareness campaigns and student participation'),
('CAP126','Sustainable transport, cycling facilities and low-emission mobility','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Sustainable transport, cycling facilities and low-emission mobility'),
('CAP127','University-wide environmental sustainability and climate action policy','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: University-wide environmental sustainability and climate action policy'),
('CAP128','Waste segregation, recycling, composting and responsible disposal','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Waste segregation, recycling, composting and responsible disposal'),
('CAP129','Water conservation, rainwater management and responsible water use','Recommended university provision; not identified in the reviewed NSU capability mapping','4. Environmental Sustainability & Animal Welfare','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 4. Environmental Sustainability & Animal Welfare

Provision: Water conservation, rainwater management and responsible water use'),
('CAP130','Accessibility standards for university events and public-facing facilities','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Accessibility standards for university events and public-facing facilities'),
('CAP131','Accessible buildings, classrooms, laboratories, digital content and services','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Accessible buildings, classrooms, laboratories, digital content and services'),
('CAP132','Accessible communication, learning materials and assistive technology','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Accessible communication, learning materials and assistive technology'),
('CAP133','Accommodation process for temporary injuries, pregnancy and caregiving needs','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Accommodation process for temporary injuries, pregnancy and caregiving needs'),
('CAP134','Anti-retaliation protection for reporting discrimination or exclusion','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Anti-retaliation protection for reporting discrimination or exclusion'),
('CAP135','Commitment to freedom of speech and constructive debate','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Existing

This provision is documented and in force.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Commitment to freedom of speech and constructive debate'),
('CAP136','Disability or accessibility policy','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Disability or accessibility policy'),
('CAP137','Fee-exempt parking for disabled students','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Existing

This provision is documented and in force.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Fee-exempt parking for disabled students'),
('CAP138','Financial aid for physically challenged students','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Existing

This provision is documented and in force.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Financial aid for physically challenged students'),
('CAP139','Formal assembly or protest procedure','Primary policy / official policy document','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Formal assembly or protest procedure'),
('CAP140','Gender equity and prevention of gender-based discrimination','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Gender equity and prevention of gender-based discrimination'),
('CAP141','Inclusive participation and representation in university activities','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Inclusive participation and representation in university activities'),
('CAP142','Institution-wide equal opportunity and non-discrimination policy','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Institution-wide equal opportunity and non-discrimination policy'),
('CAP143','Periodic accessibility audits and disability-inclusion consultation','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Periodic accessibility audits and disability-inclusion consultation'),
('CAP144','Policy on accommodating religious observance','Official NSU webpage, service, facility or procedure','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Policy on accommodating religious observance'),
('CAP145','Prayer rooms for male and female students','Official NSU webpage, service, facility or procedure','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Existing

This provision is documented and in force.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Prayer rooms for male and female students'),
('CAP146','Protection from discrimination based on race, ethnicity, caste, class or social status','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Protection from discrimination based on race, ethnicity, caste, class or social status'),
('CAP147','Protection from discrimination based on religion, belief or political affiliation','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Protection from discrimination based on religion, belief or political affiliation'),
('CAP148','Reasonable accommodation process for disability and documented needs','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Reasonable accommodation process for disability and documented needs'),
('CAP149','Recognition of peaceful, non-obstructive dissent','Primary policy / official policy document','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Existing

This provision is documented and in force.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Recognition of peaceful, non-obstructive dissent'),
('CAP150','Religious, cultural and conscience-based accommodation procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Religious, cultural and conscience-based accommodation procedures'),
('CAP151','Respect for peaceful, non-obstructive dissent','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Existing

This provision is documented and in force.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Respect for peaceful, non-obstructive dissent'),
('CAP152','Standalone equal-opportunity or non-discrimination policy','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Standalone equal-opportunity or non-discrimination policy'),
('CAP153','Students told to inform advisors of special needs','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','5. Equity, Inclusion, Accessibility & Non-Discrimination','Status: Partial

This provision is only partially documented or supported by limited evidence.

Capability area: 5. Equity, Inclusion, Accessibility & Non-Discrimination

Provision: Students told to inform advisors of special needs'),
('CAP154','Appeal of grievance outcomes and independent reconsideration','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Appeal of grievance outcomes and independent reconsideration'),
('CAP155','Complaint channels (online form and email)','Primary policy / official policy document; Official NSU webpage, service, facility or procedure; Secondary research only (not sufficient alone for verified policy claims)','6. Grievance, Appeals & Institutional Redress','Status: Existing

This provision is documented and in force.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Complaint channels (online form and email)'),
('CAP156','Complaint Committee formed under High Court directives, with zero tolerance','Primary policy / official policy document; Official NSU webpage, service, facility or procedure; Secondary research only (not sufficient alone for verified policy claims)','6. Grievance, Appeals & Institutional Redress','Status: Existing

This provision is documented and in force.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Complaint Committee formed under High Court directives, with zero tolerance'),
('CAP157','Confidential, anonymous and third-party complaint submission safeguards','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Confidential, anonymous and third-party complaint submission safeguards'),
('CAP158','Confidentiality, privacy and need-to-know access in grievance cases','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Confidentiality, privacy and need-to-know access in grievance cases'),
('CAP159','Escalation to external regulators or competent authorities where appropriate','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Escalation to external regulators or competent authorities where appropriate'),
('CAP160','Faculty grievance submission and resolution procedure','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Faculty grievance submission and resolution procedure'),
('CAP161','Formal grievance review, findings and reasoned outcome notices','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Formal grievance review, findings and reasoned outcome notices'),
('CAP162','Gender-based discrimination coverage through the Complaint Committee','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','6. Grievance, Appeals & Institutional Redress','Status: Existing

This provision is documented and in force.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Gender-based discrimination coverage through the Complaint Committee'),
('CAP163','Grievance case tracking, recordkeeping and trend analysis','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Grievance case tracking, recordkeeping and trend analysis'),
('CAP164','Grievances involving academic services, administration and university facilities','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Grievances involving academic services, administration and university facilities'),
('CAP165','Grievances involving disability accommodation and accessibility','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Grievances involving disability accommodation and accessibility'),
('CAP166','Grievances involving discrimination, harassment and unequal treatment','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Grievances involving discrimination, harassment and unequal treatment'),
('CAP167','Investigation timelines, case updates and communication with complainants','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Investigation timelines, case updates and communication with complainants'),
('CAP168','Mediation, informal resolution and facilitated settlement','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Mediation, informal resolution and facilitated settlement'),
('CAP169','Periodic review of grievance effectiveness and systemic corrective action','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Periodic review of grievance effectiveness and systemic corrective action'),
('CAP170','Proctor''s Office complaint filing (written form or email)','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','6. Grievance, Appeals & Institutional Redress','Status: Existing

This provision is documented and in force.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Proctor''s Office complaint filing (written form or email)'),
('CAP171','Protection against retaliation, victimization and interference','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Protection against retaliation, victimization and interference'),
('CAP172','Service complaints, feedback channels and institutional service recovery','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Service complaints, feedback channels and institutional service recovery'),
('CAP173','Staff and employee grievance submission and resolution procedure','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Staff and employee grievance submission and resolution procedure'),
('CAP174','Student grievance submission channels, forms and acknowledgement','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Student grievance submission channels, forms and acknowledgement'),
('CAP175','Support persons, representation and accessibility during grievance proceedings','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Support persons, representation and accessibility during grievance proceedings'),
('CAP176','Triage, jurisdiction assessment and referral of complaints','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Triage, jurisdiction assessment and referral of complaints'),
('CAP177','University-wide grievance and complaint-handling policy','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: University-wide grievance and complaint-handling policy'),
('CAP178','Student administrative appeals unrelated to academic grading or discipline','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Student administrative appeals unrelated to academic grading or discipline'),
('CAP179','Student rights to receive notices, reasons and administrative decisions','Recommended university provision; not identified in the reviewed NSU capability mapping','6. Grievance, Appeals & Institutional Redress','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 6. Grievance, Appeals & Institutional Redress

Provision: Student rights to receive notices, reasons and administrative decisions'),
('CAP180','Administrative and support staff recruitment, selection and onboarding','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Administrative and support staff recruitment, selection and onboarding'),
('CAP181','Annual leave, sick leave, parental leave and other leave entitlements','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Annual leave, sick leave, parental leave and other leave entitlements'),
('CAP182','Compensation, salary structure, allowances and payroll administration','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Compensation, salary structure, allowances and payroll administration'),
('CAP183','Conflict of interest, confidentiality and employee code of conduct','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Conflict of interest, confidentiality and employee code of conduct'),
('CAP184','Consultation, employee representation and workplace relations','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Consultation, employee representation and workplace relations'),
('CAP185','Employee benefits, insurance, retirement and welfare provisions','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Employee benefits, insurance, retirement and welfare provisions'),
('CAP186','Employee discipline coordination and procedural safeguards','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Employee discipline coordination and procedural safeguards'),
('CAP187','Employment contracts, appointment terms and probation','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Employment contracts, appointment terms and probation'),
('CAP188','Equal employment opportunity and fair recruitment practices','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Equal employment opportunity and fair recruitment practices'),
('CAP189','Exit clearance, final settlement and return of university property','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Exit clearance, final settlement and return of university property'),
('CAP190','Faculty promotion, tenure or career progression and academic rank review','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Faculty promotion, tenure or career progression and academic rank review'),
('CAP191','Faculty recruitment, selection, appointment and onboarding','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Faculty recruitment, selection, appointment and onboarding'),
('CAP192','HR governance, delegated authority and personnel administration','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: HR governance, delegated authority and personnel administration'),
('CAP193','HR policy review, employee communication and policy acknowledgement','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: HR policy review, employee communication and policy acknowledgement'),
('CAP194','Performance appraisal, feedback and performance improvement','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Performance appraisal, feedback and performance improvement'),
('CAP195','Personnel files, employee data privacy, access and retention','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Personnel files, employee data privacy, access and retention'),
('CAP196','Professional development, training and continuing education','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Professional development, training and continuing education'),
('CAP197','Resignation, retirement, termination and dismissal procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Resignation, retirement, termination and dismissal procedures'),
('CAP198','Staff promotion, transfer, secondment and career development','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Staff promotion, transfer, secondment and career development'),
('CAP199','Whistleblower protection and good-faith reporting by employees','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Whistleblower protection and good-faith reporting by employees'),
('CAP200','Workforce planning, position classification and job descriptions','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Workforce planning, position classification and job descriptions'),
('CAP201','Working hours, attendance, flexible work and remote-work arrangements','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Working hours, attendance, flexible work and remote-work arrangements'),
('CAP202','Workplace harassment, discrimination and respectful-workplace standards','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Workplace harassment, discrimination and respectful-workplace standards'),
('CAP203','Workplace health, safety, ergonomics and occupational risk management','Recommended university provision; not identified in the reviewed NSU capability mapping','7. Human Resources & Employment Relations','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 7. Human Resources & Employment Relations

Provision: Workplace health, safety, ergonomics and occupational risk management'),
('CAP204','Acceptable use of university networks, devices, email and digital platforms','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Acceptable use of university networks, devices, email and digital platforms'),
('CAP205','Accessible digital content and universal design for learning','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Accessible digital content and universal design for learning'),
('CAP206','Borrowing limits and loan periods by user group','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Borrowing limits and loan periods by user group'),
('CAP207','Canvas learning management system','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Canvas learning management system'),
('CAP208','Cybersecurity awareness, phishing prevention and incident reporting','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Cybersecurity awareness, phishing prevention and incident reporting'),
('CAP209','Digital identity, authentication and account lifecycle management','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Digital identity, authentication and account lifecycle management'),
('CAP210','Digital records management, retention schedules and secure disposal','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Digital records management, retention schedules and secure disposal'),
('CAP211','Electronic databases, e-books and off-campus library access','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Electronic databases, e-books and off-campus library access'),
('CAP212','Fines and fine-waiver application','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Fines and fine-waiver application'),
('CAP213','Information literacy, research skills and digital literacy support','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Information literacy, research skills and digital literacy support'),
('CAP214','Information security, access control, backup and disaster recovery','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Information security, access control, backup and disaster recovery'),
('CAP215','IT service availability, maintenance, support and outage communication','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: IT service availability, maintenance, support and outage communication'),
('CAP216','Learning management system governance, availability and support','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Learning management system governance, availability and support'),
('CAP217','Learning-resource copyright, licensing and fair-use compliance','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Learning-resource copyright, licensing and fair-use compliance'),
('CAP218','Library accessibility, assistive services and inclusive study environments','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Library accessibility, assistive services and inclusive study environments'),
('CAP219','Library borrowing, renewal, reservation and overdue-item procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Library borrowing, renewal, reservation and overdue-item procedures'),
('CAP220','Library collection development, access, preservation and resource licensing','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Library collection development, access, preservation and resource licensing'),
('CAP221','Library facilities and study hall','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Library facilities and study hall'),
('CAP222','Library fine waiver application to the University Librarian','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Library fine waiver application to the University Librarian'),
('CAP223','Loss and damage rules','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Loss and damage rules'),
('CAP224','Parent Portal access to grades','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Parent Portal access to grades'),
('CAP225','Patron conduct rules','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Patron conduct rules'),
('CAP226','Personal data protection and privacy in university digital systems','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Personal data protection and privacy in university digital systems'),
('CAP227','RDS portal (registration, grades, payments, degree analysis)','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: RDS portal (registration, grades, payments, degree analysis)'),
('CAP228','Responsible use of generative AI and digital learning technologies','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Responsible use of generative AI and digital learning technologies'),
('CAP229','Student email and Wi-Fi 6','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Student email and Wi-Fi 6'),
('CAP230','Access to institutional information and administrative service standards','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Access to institutional information and administrative service standards'),
('CAP231','Controlled release of transcripts','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Controlled release of transcripts'),
('CAP232','Directory versus confidential information classes','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Directory versus confidential information classes'),
('CAP233','Opt-out of directory release within ten days of registering','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Opt-out of directory release within ten days of registering'),
('CAP234','Record retention rules','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Record retention rules'),
('CAP235','Records withheld for unpaid dues or discipline','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Existing

This provision is documented and in force.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Records withheld for unpaid dues or discipline'),
('CAP236','Right to request correction of records','Official NSU webpage, service, facility or procedure','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Right to request correction of records'),
('CAP237','Student data retention, archival and secure disposal requirements','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Student data retention, archival and secure disposal requirements'),
('CAP238','Student identity, directory information and confidentiality protections','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Student identity, directory information and confidentiality protections'),
('CAP239','Student record access, privacy, correction and disclosure controls','Recommended university provision; not identified in the reviewed NSU capability mapping','8. Library, Learning Resources & Digital Governance','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 8. Library, Learning Resources & Digital Governance

Provision: Student record access, privacy, correction and disclosure controls'),
('CAP240','Awareness workshops','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Awareness workshops'),
('CAP241','Communicable disease prevention, notification and outbreak response','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Communicable disease prevention, notification and outbreak response'),
('CAP242','Crisis intervention, suicide-risk response and urgent psychological support','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Crisis intervention, suicide-risk response and urgent psychological support'),
('CAP243','Documented sanitation or facilities-hygiene policy','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Documented sanitation or facilities-hygiene policy'),
('CAP244','Emergency patient management and evacuation by NSU ambulance','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Emergency patient management and evacuation by NSU ambulance'),
('CAP245','Food safety, nutrition education and healthy-eating initiatives','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Food safety, nutrition education and healthy-eating initiatives'),
('CAP246','Formal nutrition or healthy-eating programme','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Formal nutrition or healthy-eating programme'),
('CAP247','Formal peer-support network beyond clubs','Not specified in source workbook','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Formal peer-support network beyond clubs'),
('CAP248','Free 24/7 virtual psychological support (Shukhee app)','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Free 24/7 virtual psychological support (Shukhee app)'),
('CAP249','Free consultation by MBBS medical officers','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Free consultation by MBBS medical officers'),
('CAP250','Free medicine for acute problems','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Free medicine for acute problems'),
('CAP251','Health promotion, vaccination awareness and preventive screening','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Health promotion, vaccination awareness and preventive screening'),
('CAP252','Health support and reasonable adjustments during illness or recovery','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Health support and reasonable adjustments during illness or recovery'),
('CAP253','Individual, couple, family and group counselling','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Individual, couple, family and group counselling'),
('CAP254','Institutional mentoring scheme','Not specified in source workbook','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Institutional mentoring scheme'),
('CAP255','Medical emergency response, ambulance use and referral coordination','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Medical emergency response, ambulance use and referral coordination'),
('CAP256','Medical record privacy, access and retention','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Medical record privacy, access and retention'),
('CAP257','Mental health assessment, counselling access and referral pathways','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Mental health assessment, counselling access and referral pathways'),
('CAP258','Mentoring programme responsibilities, boundaries and referral protocols','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Mentoring programme responsibilities, boundaries and referral protocols'),
('CAP259','Non-smoking and no-vaping campus rule','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Non-smoking and no-vaping campus rule'),
('CAP260','Occupational and student health risk assessment for university activities','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Occupational and student health risk assessment for university activities'),
('CAP261','On-campus emergency equipment and observation beds','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: On-campus emergency equipment and observation beds'),
('CAP262','Peer-support programme standards, training and safeguarding','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Peer-support programme standards, training and safeguarding'),
('CAP263','Prevention and response to substance misuse and dependency','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Prevention and response to substance misuse and dependency'),
('CAP264','Proctor''s Office advocacy and counselling role','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','9. Physical & Psychological Wellbeing','Status: Partial

This provision is only partially documented or supported by limited evidence.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Proctor''s Office advocacy and counselling role'),
('CAP265','Psychiatric care referral and continuity-of-care procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Psychiatric care referral and continuity-of-care procedures'),
('CAP266','Psychiatric referral','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Psychiatric referral'),
('CAP267','Psychological assessment, workshops and life-skills training','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Psychological assessment, workshops and life-skills training'),
('CAP268','Referral to specialist doctors','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Referral to specialist doctors'),
('CAP269','Sanitation, drinking-water quality and campus hygiene standards','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Sanitation, drinking-water quality and campus hygiene standards'),
('CAP270','Standalone emotional-safety policy','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Standalone emotional-safety policy'),
('CAP271','University health service scope, eligibility and confidentiality','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: University health service scope, eligibility and confidentiality'),
('CAP272','Verification of medical documents for semester drop and refund','Official NSU webpage, service, facility or procedure','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Verification of medical documents for semester drop and refund'),
('CAP273','Wellbeing support for students experiencing bereavement, trauma or crisis','Recommended university provision; not identified in the reviewed NSU capability mapping','9. Physical & Psychological Wellbeing','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Wellbeing support for students experiencing bereavement, trauma or crisis'),
('CAP274','Wheelchairs and stretchers at the Medical Center','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','9. Physical & Psychological Wellbeing','Status: Existing

This provision is documented and in force.

Capability area: 9. Physical & Psychological Wellbeing

Provision: Wheelchairs and stretchers at the Medical Center'),
('CAP275','Animal and biosafety review committees (IACUC, IBC)','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Animal and biosafety review committees (IACUC, IBC)'),
('CAP276','Animal research ethics, humane care and oversight','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Animal research ethics, humane care and oversight'),
('CAP277','Conference travel grants for core faculty','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Conference travel grants for core faculty'),
('CAP278','Copyright policy','Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Copyright policy'),
('CAP279','Ethical oversight of research animals (IACUC)','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Ethical oversight of research animals (IACUC)'),
('CAP280','Human-subjects research ethics, informed consent and participant protection','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Human-subjects research ethics, informed consent and participant protection'),
('CAP281','Innovation, entrepreneurship, technology transfer and commercialization support','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Innovation, entrepreneurship, technology transfer and commercialization support'),
('CAP282','Institutional research governance, strategy and research oversight','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Institutional research governance, strategy and research oversight'),
('CAP283','Intellectual property ownership, licensing, commercialization and revenue sharing','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Intellectual property ownership, licensing, commercialization and revenue sharing'),
('CAP284','Internal research grants through the CTRGC','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Internal research grants through the CTRGC'),
('CAP285','IRB review of human-subjects research and informed consent','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: IRB review of human-subjects research and informed consent'),
('CAP286','Laboratory biosafety, biosecurity and hazardous research materials','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Laboratory biosafety, biosecurity and hazardous research materials'),
('CAP287','Open science, open access and responsible research dissemination','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Open science, open access and responsible research dissemination'),
('CAP288','Open-access (APC) and submission-fee reimbursement','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Open-access (APC) and submission-fee reimbursement'),
('CAP289','Publication ethics and malpractice statement','Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Publication ethics and malpractice statement'),
('CAP290','Research collaboration, consultancy and external partnership agreements','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research collaboration, consultancy and external partnership agreements'),
('CAP291','Research conflict-of-interest disclosure','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research conflict-of-interest disclosure'),
('CAP292','Research conflicts of interest, commitment and financial disclosure','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research conflicts of interest, commitment and financial disclosure'),
('CAP293','Research data management, retention, sharing and reproducibility','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research data management, retention, sharing and reproducibility'),
('CAP294','Research data privacy, confidentiality and secure storage','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research data privacy, confidentiality and secure storage'),
('CAP295','Research funding eligibility, administration, monitoring and close-out','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research funding eligibility, administration, monitoring and close-out'),
('CAP296','Research funding or support open to students','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research funding or support open to students'),
('CAP297','Research integrity, fabrication, falsification and plagiarism prevention','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research integrity, fabrication, falsification and plagiarism prevention'),
('CAP298','Research involving indigenous, vulnerable or underrepresented communities','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research involving indigenous, vulnerable or underrepresented communities'),
('CAP299','Research misconduct reporting, assessment and institutional response','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research misconduct reporting, assessment and institutional response'),
('CAP300','Research proposal review, approval and registration','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research proposal review, approval and registration'),
('CAP301','Research risk assessment, fieldwork safety and international research compliance','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Research risk assessment, fieldwork safety and international research compliance'),
('CAP302','Responsible authorship, contributorship and publication practices','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Responsible authorship, contributorship and publication practices'),
('CAP303','Responsible use and disclosure of generative AI in research and scholarship','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Responsible use and disclosure of generative AI in research and scholarship'),
('CAP304','School Scientific Review Committees','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','10. Research, Innovation & Intellectual Property Rights','Status: Existing

This provision is documented and in force.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: School Scientific Review Committees'),
('CAP305','Student research support, undergraduate research and research mentorship','Recommended university provision; not identified in the reviewed NSU capability mapping','10. Research, Innovation & Intellectual Property Rights','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 10. Research, Innovation & Intellectual Property Rights

Provision: Student research support, undergraduate research and research mentorship'),
('CAP306','Aid for special children, physically challenged and indigenous students','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: Aid for special children, physically challenged and indigenous students'),
('CAP307','Career counselling and resume checking','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: Career counselling and resume checking'),
('CAP308','Career placement, employer engagement and recruitment-event standards','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Career placement, employer engagement and recruitment-event standards'),
('CAP309','Career services, internship support and graduate employability services','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Career services, internship support and graduate employability services'),
('CAP310','Emergency financial assistance and student hardship support','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Emergency financial assistance and student hardship support'),
('CAP311','Financial aid eligibility, application, renewal and review procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Financial aid eligibility, application, renewal and review procedures'),
('CAP312','Financial appeals, fee disputes and waiver review procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Financial appeals, fee disputes and waiver review procedures'),
('CAP313','IELTS, GRE, GMAT and Excel boot camps','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: IELTS, GRE, GMAT and Excel boot camps'),
('CAP314','Institutional scholarship and waiver programme (Financial Assistance Committee, Financial Aid Office)','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: Institutional scholarship and waiver programme (Financial Assistance Committee, Financial Aid Office)'),
('CAP315','Late-fee waiver petition to the Treasurer','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: Late-fee waiver petition to the Treasurer'),
('CAP316','Mock interviews and grooming workshops','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: Mock interviews and grooming workshops'),
('CAP317','On-campus recruitment and vacancy/internship announcements','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: On-campus recruitment and vacancy/internship announcements'),
('CAP318','Payment plans, instalments and financial-difficulty arrangements','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Payment plans, instalments and financial-difficulty arrangements'),
('CAP319','Scholarship selection criteria, continuation and termination rules','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Scholarship selection criteria, continuation and termination rules'),
('CAP320','Student employment','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: Student employment'),
('CAP321','Student employment eligibility, terms, compensation and supervision','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Student employment eligibility, terms, compensation and supervision'),
('CAP322','Student insurance, accident coverage and financial responsibility disclosures','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Student insurance, accident coverage and financial responsibility disclosures'),
('CAP323','Tuition and fee refund, withdrawal and deferral procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Tuition and fee refund, withdrawal and deferral procedures'),
('CAP324','Tuition refund schedule','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: Tuition refund schedule'),
('CAP325','Tuition setting, fee publication and student financial disclosure','Recommended university provision; not identified in the reviewed NSU capability mapping','11. Student Finance & Career Support','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 11. Student Finance & Career Support

Provision: Tuition setting, fee publication and student financial disclosure'),
('CAP326','Waiver for children of freedom fighters','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','11. Student Finance & Career Support','Status: Existing

This provision is documented and in force.

Capability area: 11. Student Finance & Career Support

Provision: Waiver for children of freedom fighters'),
('CAP327','Alumni engagement and student-to-alumni transition activities','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Alumni engagement and student-to-alumni transition activities'),
('CAP328','Annual picnic and Doa Mahfil','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Annual picnic and Doa Mahfil'),
('CAP329','Club conduct and promotion rules','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Club conduct and promotion rules'),
('CAP330','Club system under the Office of Student Affairs','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Club system under the Office of Student Affairs'),
('CAP331','Cultural and creative clubs','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Cultural and creative clubs'),
('CAP332','Cultural events and productions','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Cultural events and productions'),
('CAP333','Earth Club','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Earth Club'),
('CAP334','Ethics & Diversity Club','Primary policy / official policy document; Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Ethics & Diversity Club'),
('CAP335','Faculty advisers and annual executive bodies','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Faculty advisers and annual executive bodies'),
('CAP336','Formal service-learning or volunteering programme','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Formal service-learning or volunteering programme'),
('CAP337','Games & Sports Club','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Games & Sports Club'),
('CAP338','Inclusive access to sports, recreation and student activities','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Inclusive access to sports, recreation and student activities'),
('CAP339','Inter-university activities, competitions and student delegations','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Inter-university activities, competitions and student delegations'),
('CAP340','National-day and cultural celebrations','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: National-day and cultural celebrations'),
('CAP341','Open Auditorium for events','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Open Auditorium for events'),
('CAP342','Playing fields and open playground','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Playing fields and open playground'),
('CAP343','Professional student chapters (ACM, IEEE, ICMA)','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Professional student chapters (ACM, IEEE, ICMA)'),
('CAP344','Recreation Center and student lounge','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Recreation Center and student lounge'),
('CAP345','Recreation, athletics and intramural sports participation rules','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Recreation, athletics and intramural sports participation rules'),
('CAP346','Service-learning programme design, supervision and recognition','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Service-learning programme design, supervision and recognition'),
('CAP347','Social Services Club and service drives (blood donation, Eid donations)','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Social Services Club and service drives (blood donation, Eid donations)'),
('CAP348','Sports & Fitness Center (multipurpose gym, basketball court)','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Sports & Fitness Center (multipurpose gym, basketball court)'),
('CAP349','Sports tournaments and women''s sports events','Official NSU webpage, service, facility or procedure','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Sports tournaments and women''s sports events'),
('CAP350','Student club constitution, governance and financial accountability','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student club constitution, governance and financial accountability'),
('CAP351','Student club elections, executive transition and handover requirements','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student club elections, executive transition and handover requirements'),
('CAP352','Student club registration, recognition, renewal and closure procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student club registration, recognition, renewal and closure procedures'),
('CAP353','Student event approval, venue booking and event-management procedures','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student event approval, venue booking and event-management procedures'),
('CAP354','Student leadership development and co-curricular recognition','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student leadership development and co-curricular recognition'),
('CAP355','Student organization funding, grants and expenditure reporting','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student organization funding, grants and expenditure reporting'),
('CAP356','Student orientation, transition and campus community-building programmes','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student orientation, transition and campus community-building programmes'),
('CAP357','Student union or representative association framework','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student union or representative association framework'),
('CAP358','Student volunteering, community service and civic engagement opportunities','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student volunteering, community service and civic engagement opportunities'),
('CAP359','Recently launched NSU Civil Engineering Club (institutional/student initiative)','User-provided context; official NSU confirmation or club documentation should be attached as evidence','12. Student Life, Recreation & Community Engagement','Status: Existing

This provision is documented and in force.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Recently launched NSU Civil Engineering Club (institutional/student initiative)'),
('CAP360','Formal student union or government','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Formal student union or government'),
('CAP361','Student consultation and policy-feedback mechanisms','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student consultation and policy-feedback mechanisms'),
('CAP362','Student participation in institutional committees and decision-making','Recommended university provision; not identified in the reviewed NSU capability mapping','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student participation in institutional committees and decision-making'),
('CAP363','Student representation on decision-making bodies','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Student representation on decision-making bodies'),
('CAP364','Systematic student policy-input mechanism','Official NSU webpage, service, facility or procedure; Primary policy / official policy document','12. Student Life, Recreation & Community Engagement','Status: Missing

This provision was not identified in the reviewed NSU capability mapping. It is a recommended university provision.

Capability area: 12. Student Life, Recreation & Community Engagement

Provision: Systematic student policy-input mechanism');