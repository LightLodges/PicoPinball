'*****************************************************************************************
' SIGNAL  -  Robins' Hood pinball for Visual Pinball X 10.9, by Evo (Realitycraft)
' Rules ported from the Pillowfort table (src/PinballGame.ts):
'  - Eight cities, Oakland first. Each city has a mission (Food Run: 4 orbits; Heatwave: 4 ramps in 36 s;
'    Rent Party: 12 bumpers; Flood Cleanup: all 4 Street Gates; Disappearing Wall: the moving lit shot 3 times).
'    A cleared mission opens the City Gate; the right orbit takes the signal to the next city. Street Gates, ramps
'    and the mural also charge the gate. The Brick Portal moves the signal on when its charge is full.
'  - Orbits, ramps, the Upper Arch and the Tower Vault give supplies; bank them at the Community Fridge.
'  - Tower Vault: 3 locks start Take Back the Block multiball (vault jackpots + the Sheriff's bounty, ramp jackpots,
'    every 3rd a super jackpot). The portal during multiball starts Crimson Swarm.
'  - All four comm relays: Will patches the crew in (new crew role) and starts multiball.
'  - C-L-O-A-K lanes: multiplier +1 and a new crew role. The flippers move the lit letters.
'  - Hit all five Robins for a Signal Rally: 30 s, light shots, hit 4 of them.
'  - Collaborative mural: 4 stages, then 25,000, multiplier +1 and 2 gate charges.
'  - Shield targets and fridge deliveries charge the Safe Zone Shield (the bar between the flippers, 10 s).
'  - The Sheriff's sweeps (red alerts): hit the marked shot in time or lose the supplies you carry.
'  - Crew roles in order: Writer (tag shot), DJ, MC (12 s ball save), Dancer (kickback), Producer (extra live ball),
'    Photographer (extra ball). All eight cities lit: Every Block Lit (3x scoring, 4 balls).
'*****************************************************************************************
Const BallsPerGame = 3
Const RampSpeed = 4.1           ' a ramp entrance takes the ball moving up faster than this (web: 190 px/s)
Const SubwaySpeed = 2.6         ' web: 120 px/s

Dim GameOn, BallNum, Score, BIP, Mult, BallSave, SaveArmed, ExtraBalls, Tilted
Dim City, CityDone(7), CitiesDone, Prog, ChalT, Supplies, Streak
Dim PortalCharge, GateCharge, GateOpen, Locks, Multiball, Swarm, SwarmMult, Jackpots, Bounty
Dim Lane(4), Comm(3), StreetGate(3), Robin(4), RallyT, RallyHits, RallyShot(4)
Dim MuralStage, ShieldCharge, ShieldT, Crew, TagLit, KickLit, Bumps, SprayHits, GoldT, WizardT
Dim AlertT, AlertShot, AlertCool, LitShot, LitShotT, SkillT, MsgT, AttractT, LedT, LedN, T100
Dim HoldT(2), HoldK, PendingServe, ServeT, AddQ, AddT
Dim RampQ(1), RampT(1), SubQ(1), SubT(1), OrbitCool(1)
Dim CityName, CityLine, CityVO, ChalKind, ChalGoal, ChalLimit, ChalName, CrewName, LedRobins

CityName = Array("OAKLAND", "LOS ANGELES", "ATLANTA", "MINNEAPOLIS", "BALTIMORE", "MIAMI", "BARCELONA", "MEDELLIN")
CityVO = Array("vo_city_oakland", "vo_city_los_angeles", "vo_city_atlanta", "vo_city_minneapolis", "vo_city_baltimore", "vo_city_miami", "vo_city_barcelona", "vo_city_medellin")
' 0 food run (orbits), 1 heatwave (ramps, timed), 2 rent party (bumpers), 3 flood (street gates), 4 disappearing wall (lit shot)
ChalKind = Array(0, 1, 2, 3, 4, 1, 0, 4)
ChalGoal = Array(4, 4, 12, 4, 3, 4, 4, 3)
ChalLimit = Array(0, 360, 0, 0, 0, 360, 0, 0)
ChalName = Array("FOOD RUN", "HEATWAVE COOLING RUN", "RENT PARTY", "FLOOD CLEANUP", "DISAPPEARING WALL", "HEATWAVE COOLING RUN", "FOOD RUN", "DISAPPEARING WALL")
CityLine = Array("MARIAN // Oakland's live! Rip 4 orbits for the Solar Mesh", _
	"MARIAN // L.A. heatwave! Chain 4 ramps before it boils over", _
	"MARIAN // Sweet Auburn rent party! 12 bumper hits", _
	"MARIAN // Powderhorn's flooding! Drop all 4 Street Gates", _
	"MARIAN // Baltimore buff trucks! Hit the moving lit shot 3 times", _
	"MARIAN // Miami storm heat! 4 ramps in time", _
	"MARIAN // Raval food run! Rip 4 orbits", _
	"MARIAN // Comuna murals! Hit the moving lit shot 3 times")
CrewName = Array("THE WRITER", "THE DJ", "THE MC", "THE DANCER", "THE PRODUCER", "THE PHOTOGRAPHER")
LedRobins = Array("LED Robin zara", "LED Robin nadia", "LED Robin imani", "LED Robin soraia", "LED Robin tasha")

'---------------------------------------------------------------- setup
Sub Table1_Init()
	GameOn = False : Score = 0 : BIP = 0 : City = 0
	ShieldBar.IsDropped = True
	ShowCity 0
	ResetLights
	ScoreText.Text = "SIGNAL"
	InfoText.Text = "PRESS START"
	PlaySound "bgm_crimson_signal", -1, 0.12
End Sub

Sub Table1_Exit()
	StopSound "bgm_crimson_signal"
End Sub

Sub ResetLights()
	Dim l
	For Each l In Array(LC, LL, LO, LA, LK, LLock, LGate, LPortal, LKickback, LShield, LSpray, LMural1, LMural2, LFridge, LTag, _
		LShootAgain, LJackpot, LRampL, LRampR, LOrbitL, LOrbitR, LRobin1, LRobin2, LRobin3, LRobin4, LRobin5, LShot1, LShot2, LShot3, LShot4, LShot5)
		l.State = 0
	Next
End Sub

'---------------------------------------------------------------- keys
Sub Table1_KeyDown(ByVal keycode)
	If keycode = StartGameKey And Not GameOn Then StartGame
	If keycode = LeftFlipperKey Then
		LeftFlipper.RotateToEnd : PlaySound "sfx_flipper_up", 0, 0.5
		RotateLanes -1
	End If
	If keycode = RightFlipperKey Then
		RightFlipper.RotateToEnd : PlaySound "sfx_flipper_up", 0, 0.5
		RotateLanes 1
	End If
	If keycode = PlungerKey Then Plunger.PullBack
	If keycode = LeftTiltKey Then Nudge 90, 2 : PlaySound "sfx_nudge", 0, 0.5
	If keycode = RightTiltKey Then Nudge 270, 2 : PlaySound "sfx_nudge", 0, 0.5
	If keycode = CenterTiltKey Then Nudge 0, 2 : PlaySound "sfx_nudge", 0, 0.5
End Sub

Sub Table1_KeyUp(ByVal keycode)
	If keycode = LeftFlipperKey Then LeftFlipper.RotateToStart : PlaySound "sfx_flipper_down", 0, 0.4
	If keycode = RightFlipperKey Then RightFlipper.RotateToStart : PlaySound "sfx_flipper_down", 0, 0.4
	If keycode = PlungerKey Then
		Plunger.Fire
		PlaySound "sfx_plunger", 0, 0.8
		If GameOn Then SkillT = 40
	End If
End Sub

'---------------------------------------------------------------- game flow
Sub StartGame()
	Dim i
	GameOn = True : BallNum = 1 : Score = 0 : Mult = 1 : ExtraBalls = 0
	City = 0 : CitiesDone = 0 : Supplies = 0 : Streak = 0 : PortalCharge = 0 : GateCharge = 0 : GateOpen = False
	Locks = 0 : Multiball = False : Swarm = False : SwarmMult = 2 : Jackpots = 0 : Bounty = 25000
	MuralStage = 0 : ShieldCharge = 0 : ShieldT = 0 : Crew = 0 : TagLit = False : KickLit = False : SprayHits = 0 : GoldT = 0 : WizardT = 0
	AlertT = 0 : AlertCool = 30 : RallyT = 0
	For i = 0 To 7 : CityDone(i) = False : Next
	For i = 0 To 4 : Lane(i) = False : Robin(i) = False : Next
	For i = 0 To 3 : Comm(i) = False : StreetGate(i) = False : Next
	ResetLights
	ResetRobins
	ShowCity 0
	StartChallenge
	SaveArmed = True
	PlaySound "vo_city_welcome", 0, 1
	ShowMessage "MARIAN // The Robins are on the signal. Oakland first.", 40
	ServeBall
End Sub

Sub ServeBall()
	BallRelease.CreateBall
	BallRelease.Kick 180, 1
	BIP = BIP + 1
	UpdateDisplay
End Sub

Sub LaneExit_Hit()
	If SaveArmed Then
		BallSave = 100
		SaveArmed = False
	End If
End Sub

Sub Drain_Hit()
	Drain.DestroyBall
	BIP = BIP - 1
	PlaySound "sfx_drain", 0, 0.8
	If Not GameOn Then Exit Sub
	If BallSave > 0 Then
		ShowMessage "MARIAN // I got you. Ball saved.", 20
		PlaySound "vo_we_got_this", 0, 1
		PendingServe = True : ServeT = 8
		Exit Sub
	End If
	If BIP > 0 Then
		If Multiball And BIP = 1 Then EndMultiball
		Exit Sub
	End If
	If PendingServe Or AddQ > 0 Or Busy() Then Exit Sub
	EndOfBall
End Sub

Function Busy()
	Busy = (RampQ(0) + RampQ(1) + SubQ(0) + SubQ(1) > 0)
End Function

Sub EndOfBall()
	Dim bonus
	bonus = (CitiesDone * 20000 + Supplies * 2500 + Crew * 5000) * Mult
	If bonus > 0 Then
		Score = Score + bonus
		ShowMessage "BLOCK BONUS " & FormatNumber(bonus, 0), 25
	End If
	Supplies = 0
	If Multiball Then EndMultiball
	ShieldT = 0 : ShieldBar.IsDropped = True : LShield.State = 0
	SaveArmed = True
	If ExtraBalls > 0 Then
		ExtraBalls = ExtraBalls - 1
		LShootAgain.State = Abs(ExtraBalls > 0)
		PendingServe = True : ServeT = 15
		Exit Sub
	End If
	BallNum = BallNum + 1
	If BallNum > BallsPerGame Then
		GameOver
	Else
		PlaySound "vo_stay_low", 0, 1
		PendingServe = True : ServeT = 15
	End If
End Sub

Sub GameOver()
	GameOn = False
	PlaySound "vo_out_of_signal", 0, 1
	ShowMessage "OUT OF SIGNAL - PRESS START", 0
	UpdateDisplay
End Sub

'---------------------------------------------------------------- scoring and display
Sub AddScore(pts)
	If Not GameOn Then Exit Sub
	Dim m : m = Mult
	If GoldT > 0 Then m = m * 2
	If WizardT > 0 Then m = m * 3
	Score = Score + pts * m
	UpdateDisplay
End Sub

Sub UpdateDisplay()
	ScoreText.Text = FormatNumber(Score, 0)
	If MsgT = 0 Then
		If GameOn Then
			InfoText.Text = CityName(City) & " - " & ChalName(City) & " " & Prog & "/" & ChalGoal(City) & "  -  BALL " & BallNum & "  -  " & Mult & "X"
		Else
			InfoText.Text = "PRESS START"
		End If
	End If
End Sub

Sub ShowMessage(txt, ticks)
	InfoText.Text = txt
	MsgT = ticks
End Sub

'---------------------------------------------------------------- the city around the table
Sub ShowCity(n)
	CityVisible City, False
	City = n
	CityVisible City, True
	LedBack.Image = "LED City " & n
End Sub

Sub StartChallenge()
	Dim i
	Prog = 0 : ChalT = 0 : Bumps = 0 : GateCharge = 0 : GateOpen = False : LGate.State = 0
	For i = 0 To 3 : StreetGate(i) = False : Next
	If ChalLimit(City) > 0 Then ChalT = ChalLimit(City)
	LitShot = -1 : LitShotT = 0
	If ChalKind(City) = 4 Then LitShot = 0 : LitShotT = 40
	ShotLights
	LOrbitL.State = Abs(ChalKind(City) = 0) * 2 : LOrbitR.State = Abs(ChalKind(City) = 0) * 2
	LRampL.State = Abs(ChalKind(City) = 1) * 2 : LRampR.State = Abs(ChalKind(City) = 1) * 2
	UpdateDisplay
End Sub

Sub ShotLights()
	Dim i, l
	i = 0
	For Each l In Array(LShot1, LShot2, LShot3, LShot4, LShot5)
		l.State = Abs(i = LitShot) * 2
		If AlertT > 0 And i = AlertShot Then l.State = 2
		i = i + 1
	Next
End Sub

Sub NextCity(viaPortal)
	Dim prev : prev = City
	ShowCity NextIdx()
	PlaySound "sfx_city_switch", 0, 0.8
	PlaySound CityVO(City), 0, 1
	If CitiesDone >= 2 Then PlaySound "vo_multicity_cities_linked", 0, 0.9
	ShowMessage "ROBIN // " & CityName(prev) & " to " & CityName(City) & ": " & CityLine(City), 50
	StartChallenge
End Sub

Sub Advance(n, label)
	If CityDone(City) Then Exit Sub
	Prog = Prog + n
	If ChalLimit(City) > 0 Then
		ChalT = ChalT + 60
		If ChalT > ChalLimit(City) Then ChalT = ChalLimit(City)
	End If
	If Prog >= ChalGoal(City) Then
		CompleteChallenge
	Else
		ShowMessage label & " " & Prog & "/" & ChalGoal(City), 20
		If Prog = ChalGoal(City) - 1 Then StartAlert 160, 2
	End If
	UpdateDisplay
End Sub

Sub CompleteChallenge()
	CityDone(City) = True
	CitiesDone = CitiesDone + 1
	Prog = ChalGoal(City)
	AddScore 25000
	PortalCharge = 4 : LPortal.State = 2
	OpenGate
	RecruitCrew
	LitShot = -1 : ShotLights
	PlaySound "vo_mural_complete", 0, 1
	ShowMessage CityName(City) & " LIT! The Robins send the blueprint on.", 40
	If CitiesDone >= 8 And WizardT = 0 Then StartWizard
End Sub

Sub ChargeGate(n, label)
	If GateOpen Then Exit Sub
	GateCharge = GateCharge + n
	If GateCharge >= 3 Then OpenGate
End Sub

Sub OpenGate()
	If GateOpen Then Exit Sub
	GateOpen = True : GateCharge = 3 : LGate.State = 2
	PlaySound "vo_gate_open", 0, 1
	ShowMessage "CITY GATE OPEN - shoot the right orbit to " & CityName((City + 1) Mod 8), 35
End Sub

'---------------------------------------------------------------- crew
Sub RecruitCrew()
	If Crew >= 6 Then Exit Sub
	Select Case Crew
		Case 0 : TagLit = True : LTag.State = 2
		Case 2 : BallSave = 120
		Case 3 : KickLit = True : LKickback.State = 1 : Kickback.Enabled = True
		Case 4 : AddBalls 1
		Case 5 : ExtraBalls = ExtraBalls + 1 : LShootAgain.State = 1
	End Select
	Crew = Crew + 1
	PlaySound "vo_rally_recruit", 0, 1
	ShowMessage "WILL // " & CrewName(Crew - 1) & " is on the signal", 25
End Sub

'---------------------------------------------------------------- multiball
Sub AddBalls(n)
	AddQ = AddQ + n : AddT = 6
End Sub

Sub StartMultiball()
	If Multiball And Not Swarm Then StartSwarm : Exit Sub
	Multiball = True : Jackpots = 0
	PortalCharge = 0 : LPortal.State = 0
	LJackpot.State = 2 : LRampL.State = 2 : LRampR.State = 2 : LLock.State = 2
	BallSave = 120
	If BIP < 3 Then AddBalls 3 - BIP
	PlaySound "vo_multiball_crew", 0, 1
	PlaySound "sfx_multiball", 0, 0.9
	ShowMessage "TAKE BACK THE BLOCK MULTIBALL!", 40
End Sub

Sub StartSwarm()
	Swarm = True : Multiball = True
	If SwarmMult < 2 Then SwarmMult = 2
	BallSave = 200
	If BIP < 5 Then AddBalls 5 - BIP
	PlaySound "vo_signal_swarm", 0, 1
	ShowMessage "CRIMSON SWARM! Every Robin in the city", 40
End Sub

Sub EndMultiball()
	Multiball = False : Swarm = False : SwarmMult = 2
	LJackpot.State = 0 : LLock.State = 0
	LRampL.State = Abs(ChalKind(City) = 1) * 2 : LRampR.State = Abs(ChalKind(City) = 1) * 2
	UpdateDisplay
End Sub

Sub Jackpot(pts, label)
	AddScore pts
	PlaySound "vo_hit_it", 0, 1
	ShowMessage label & " " & FormatNumber(pts * Mult, 0), 22
End Sub

'---------------------------------------------------------------- the Sheriff's sweeps (red alerts)
' shots: 0 left orbit, 1 upper arch, 2 tower vault, 3 community fridge, 4 brick portal
Sub StartAlert(ticks, shot)
	If AlertT > 0 Or RallyT > 0 Or Not GameOn Then Exit Sub
	AlertT = ticks : AlertShot = shot
	ShotLights
	PlaySound "vo_she_needs_help", 0, 1
	ShowMessage "THE SHERIFF'S SWEEP! Hit the flashing shot", 35
End Sub

Function AlertHit(shot)
	AlertHit = False
	If AlertT > 0 And shot = AlertShot Then
		AddScore 20000 + AlertT * 100
		AlertT = 0 : AlertCool = 360
		ShotLights
		PlaySound "vo_i_can_help_her", 0, 1
		ShowMessage "SWEEP BEATEN! The Sheriff loses the trail", 25
		AlertHit = True
	End If
End Function

Sub AlertMissed()
	PlaySound "vo_warden_seize", 0, 1
	ShowMessage "The Sheriff seized your supplies", 25
	Supplies = 0
	AlertCool = 360
	ShotLights
End Sub

Sub LitShotHit(shot)
	If ChalKind(City) = 4 And shot = LitShot And Not CityDone(City) Then
		Advance 1, "LIT SHOT"
		LitShot = (LitShot + 2) Mod 5 : LitShotT = 40
		ShotLights
	End If
	AlertHit shot
End Sub

'---------------------------------------------------------------- Signal Rally (all five Robins)
Sub ResetRobins()
	Dim i
	For i = 0 To 4 : Robin(i) = False : Next
	Robin1.IsDropped = False : Robin2.IsDropped = False : Robin3.IsDropped = False : Robin4.IsDropped = False : Robin5.IsDropped = False
	RallyCard 0, False : RallyCard 1, False : RallyCard 2, False : RallyCard 3, False : RallyCard 4, False
	LRobin1.State = 0 : LRobin2.State = 0 : LRobin3.State = 0 : LRobin4.State = 0 : LRobin5.State = 0
End Sub

Sub Robin1_Hit() : RobinHit 0, Robin1, LRobin1 : End Sub
Sub Robin2_Hit() : RobinHit 1, Robin2, LRobin2 : End Sub
Sub Robin3_Hit() : RobinHit 2, Robin3, LRobin3 : End Sub
Sub Robin4_Hit() : RobinHit 3, Robin4, LRobin4 : End Sub
Sub Robin5_Hit() : RobinHit 4, Robin5, LRobin5 : End Sub

Sub RobinHit(i, t, l)
	t.IsDropped = True
	RallyCard i, True
	l.State = 1
	PlaySound "sfx_target", 0, 0.7
	If Robin(i) Then Exit Sub
	Robin(i) = True
	AddScore 3500
	LedN = i : LedT = 60
	Dim n, k : n = 0
	For k = 0 To 4 : n = n - Robin(k) : Next
	If RallyT > 0 Then
		RallyT = RallyT + 40 : AddScore 5000
	ElseIf n >= 5 Then
		StartRally
	Else
		ShowMessage "ROBIN " & n & "/5 on the signal", 20
	End If
End Sub

Sub StartRally()
	Dim i
	RallyT = 300 : RallyHits = 0
	For i = 0 To 4 : RallyShot(i) = True : Next
	AlertT = 0
	BallSave = 100
	LRampL.State = 2 : LRampR.State = 2 : LOrbitL.State = 2 : LOrbitR.State = 2 : LMural1.State = 2 : LMural2.State = 2
	PlaySound "vo_rally_start", 0, 1
	ShowMessage "SIGNAL RALLY! " & CityName(City) & " - hit 4 lit shots", 40
End Sub

' rally shots: 0 left ramp, 1 right ramp, 2 left orbit, 3 right orbit (city gate), 4 mural
Sub RallyShotHit(i)
	If RallyT = 0 Or Not RallyShot(i) Then Exit Sub
	RallyShot(i) = False
	RallyHits = RallyHits + 1
	AddScore 15000 * RallyHits
	PlaySound "vo_crew_link", 0, 0.9
	If RallyHits >= 4 Then
		AddScore 75000
		PlaySound "vo_rally_victory", 0, 1
		ShowMessage "RALLY WON! The whole block shows up", 40
		EndRally
	Else
		ShowMessage "RALLY " & RallyHits & "/4", 15
	End If
End Sub

Sub EndRally()
	RallyT = 0
	ResetRobins
	LMural1.State = 0 : LMural2.State = 0
	LOrbitL.State = Abs(ChalKind(City) = 0) * 2 : LOrbitR.State = Abs(ChalKind(City) = 0) * 2
	LRampL.State = Abs(ChalKind(City) = 1 Or Multiball) * 2 : LRampR.State = Abs(ChalKind(City) = 1 Or Multiball) * 2
End Sub

' the Robin cards sink into the playfield when knocked down
Sub RallyCard(i, down)
	Dim z : z = 0
	If down Then z = -90
	Select Case i
		Case 0 : Rally0_Set z, 0
		Case 1 : Rally1_Set z, 0
		Case 2 : Rally2_Set z, 0
		Case 3 : Rally3_Set z, 0
		Case 4 : Rally4_Set z, 0
	End Select
End Sub

'---------------------------------------------------------------- mural, shield, fridge
Sub AdvanceMural(label)
	If MuralStage >= 4 Then MuralStage = 0
	MuralStage = MuralStage + 1
	If MuralStage >= 4 Then
		AddScore 25000
		If Mult < 8 Then Mult = Mult + 1
		ChargeGate 2, "MURAL"
		PlaySound "vo_mural_complete", 0, 1
		ShowMessage "COLLAB MURAL COMPLETE! " & Mult & "X", 30
	Else
		If MuralStage = 1 Then AddScore 3500
		If MuralStage = 2 Then AddScore 5000
		If MuralStage = 3 Then AddScore 7500
		PlaySound "vo_mural_stage" & MuralStage, 0, 1
		ShowMessage "COLLAB MURAL " & MuralStage & "/4 - " & label, 20
	End If
End Sub

Sub ChargeShield(n)
	If ShieldT > 0 Then Exit Sub
	ShieldCharge = ShieldCharge + n
	If ShieldCharge >= 100 Then
		ShieldCharge = 0 : ShieldT = 100
		ShieldBar.IsDropped = False : LShield.State = 2
		PlaySound "sfx_shield_on", 0, 0.8
		ShowMessage "SAFE ZONE SHIELD UP", 20
	End If
End Sub

Sub Fridge_Hit()
	Hold 1
	LitShotHit 3
	If Supplies > 0 Then
		Streak = Streak + 1
		Dim pay : pay = Supplies * 4500 * (1 + Int(Streak / 3))
		If Streak > 1 Then pay = pay + Streak * 1500
		AddScore pay
		ChargeShield 25
		PlaySound "vo_aid_fridge", 0, 1
		ShowMessage "FRIDGE STOCKED! " & Supplies & " supplies to the block", 25
		If Supplies >= 3 Then RecruitCrew
		Supplies = 0
	Else
		AddScore 1800
	End If
End Sub

'---------------------------------------------------------------- scoops (2 second holds, kicked out as on the web table)
Sub Hold(k)
	HoldT(k) = 20
	PlaySound "sfx_comm_relay", 0, 0.5
End Sub

Sub TowerVault_Hit()
	Hold 0
	Supplies = Supplies + 2
	AddScore 6500
	LitShotHit 2
	If Multiball Then
		Jackpot 25000 + Bounty, "VAULT JACKPOT + SHERIFF'S BOUNTY"
		Bounty = 25000
		Exit Sub
	End If
	Locks = Locks + 1
	If Locks >= 3 Then
		Locks = 0
		StartMultiball
	ElseIf Locks = 2 Then
		ShowMessage "TOWER VAULT LOCK 2/3", 20
		If AlertCool = 0 Then StartAlert 180, 3
	Else
		ShowMessage "TOWER VAULT LOCK 1/3 - Apex Holdings is watching", 20
	End If
End Sub

Sub Portal_Hit()
	Hold 2
	LitShotHit 4
	If Multiball Then
		Jackpots = Jackpots + 1
		If Not Swarm Then
			StartSwarm
		Else
			Jackpot 35000 * SwarmMult, "SWARM JACKPOT"
			If SwarmMult < 8 Then SwarmMult = SwarmMult + 1
		End If
		NextCity True
		Exit Sub
	End If
	If PortalCharge >= 4 Then
		PortalCharge = 0 : LPortal.State = 0
		PlaySound "vo_go_portal", 0, 1
		NextCity True
	Else
		PortalCharge = PortalCharge + 2
		If PortalCharge >= 4 Then LPortal.State = 2 Else LPortal.State = 1
		AddScore 3500
	End If
End Sub

'---------------------------------------------------------------- orbits, arch, ramps, subways
' orbit sensors count a pass either way, once per 0.6 s, as on the web table
Sub LeftOrbit_Hit()
	If OrbitCool(0) > 0 Then Exit Sub
	OrbitCool(0) = 6
	OrbitPass 0
End Sub
Sub RightOrbit_Hit()
	If OrbitCool(1) > 0 Then Exit Sub
	OrbitCool(1) = 6
	OrbitPass 1
End Sub

Sub OrbitPass(side)
	Dim pts : pts = 3200
	If ChalKind(City) = 0 Then pts = pts + 1500
	AddScore pts
	Supplies = Supplies + 1
	If side = 0 Then LitShotHit 0
	RallyShotHit 2 + side
	If side = 1 And GateOpen Then
		GateBreakthrough
		Exit Sub
	End If
	If ChalKind(City) = 0 Then
		Advance 1, "DELIVERY LOOP"
	ElseIf Multiball Then
		Jackpot 20000, "ORBIT JACKPOT"
	End If
End Sub

Sub GateBreakthrough()
	GateOpen = False : GateCharge = 0 : LGate.State = 0
	AddScore 18000
	Supplies = Supplies + 2
	RecruitCrew
	PlaySound "vo_gate_handoff", 0, 1
	NextCity False
End Sub

Sub LeftSpinner_Spin()
	AddScore 450
	PlaySound "sfx_click", 0, 0.3
End Sub

Sub UpperSecret_Hit()
	Supplies = Supplies + 1
	AddScore 12000
	LitShotHit 1
	If Multiball And Bounty > 0 Then
		Jackpot Bounty, "SHERIFF'S BOUNTY CLAIMED"
		Bounty = 25000
	End If
End Sub

Sub RampLIn_Hit() : RideRamp RampLIn, 0 : End Sub
Sub RampRIn_Hit() : RideRamp RampRIn, 1 : End Sub

Sub RideRamp(trig, side)
	If ActiveBall.VelY > -RampSpeed Then Exit Sub
	trig.DestroyBall
	RampQ(side) = RampQ(side) + 1 : RampT(side) = 11
	PlaySound "sfx_spray_can", 0, 0.4
End Sub

Sub RampDone(side)
	Supplies = Supplies + 1
	ChargePortal 2
	RallyShotHit side
	AdvanceMural "RAMP"
	ChargeGate 1, "RAMP"
	If ChalKind(City) = 1 Then AddScore 8000 : Advance 1, "COOLING RAMP"
	If Multiball Then
		Jackpots = Jackpots + 1
		If Swarm Then
			Jackpot 35000 * SwarmMult, "SWARM JACKPOT"
			If SwarmMult < 8 Then SwarmMult = SwarmMult + 1
		ElseIf Jackpots Mod 3 = 0 Then
			Jackpot 50000, "SUPER JACKPOT"
		Else
			Jackpot 25000, "JACKPOT"
		End If
	Else
		AddScore 5500
	End If
End Sub

Sub SubwayLIn_Hit() : RideSubway SubwayLIn, 0 : End Sub
Sub SubwayRIn_Hit() : RideSubway SubwayRIn, 1 : End Sub
Sub RideSubway(trig, side)
	If Sqr(ActiveBall.VelX ^ 2 + ActiveBall.VelY ^ 2) < SubwaySpeed Then Exit Sub
	trig.DestroyBall
	SubQ(side) = SubQ(side) + 1 : SubT(side) = 7
End Sub

Sub SubwayDone(side)
	If AlertT > 0 Or Multiball Then AddScore 20000 Else AddScore 10000
	PlaySound "vo_dont_let_them_see", 0, 0.9
	ShowMessage "SUBWAY GETAWAY", 15
End Sub

Sub Kickback_Hit()
	Kickback.Kick 0, 14
	AddScore 3500
	KickLit = False : LKickback.State = 0 : Kickback.Enabled = False
	PlaySound "sfx_slingshot", 0, 0.9
End Sub

'---------------------------------------------------------------- bumpers, slings, spray can
Sub BumperL_Hit() : Bump : End Sub
Sub BumperR_Hit() : Bump : End Sub
Sub BumperC_Hit() : Bump : End Sub
Sub Bump()
	AddScore 1200
	PlaySound "sfx_bumper", 0, 0.7
	If ChalKind(City) = 2 Then Advance 1, "RENT PARTY"
End Sub
Sub LeftSling_Slingshot() : AddScore 650 : PlaySound "sfx_slingshot", 0, 0.7 : End Sub
Sub RightSling_Slingshot() : AddScore 650 : PlaySound "sfx_slingshot", 0, 0.7 : End Sub

Sub SprayCan_Hit()
	AddScore 2500
	PlaySound "sfx_spray_can", 0, 0.8
	SprayHits = SprayHits + 1
	If SprayHits Mod 8 = 0 Then
		GoldT = 160 : LSpray.State = 2
		PlaySound "vo_throw_it_up", 0, 1
		ShowMessage "GOLD SPRAY CAN - 2X SCORING", 25
	End If
End Sub

'---------------------------------------------------------------- lanes
Sub LaneC_Hit() : LaneHit 0 : End Sub
Sub LaneL_Hit() : LaneHit 1 : End Sub
Sub LaneO_Hit() : LaneHit 2 : End Sub
Sub LaneA_Hit() : LaneHit 3 : End Sub
Sub LaneK_Hit() : LaneHit 4 : End Sub

Sub LaneHit(i)
	If Lane(i) Then AddScore 600 Else AddScore 1800
	Lane(i) = True
	If SkillT > 0 Then
		SkillT = 0
		If i = 2 Then
			AddScore 15000 : Supplies = Supplies + 1
			PlaySound "vo_throw_it_up", 0, 1
			ShowMessage "SKILL SHOT!", 20
		End If
	End If
	LaneLights
	If Lane(0) And Lane(1) And Lane(2) And Lane(3) And Lane(4) Then
		If Mult < 8 Then Mult = Mult + 1
		AddScore 15000
		ClearLanes
		RecruitCrew
		ShowMessage "C-L-O-A-K! " & Mult & "X", 25
	Else
		ChargePortal 1
	End If
End Sub

Sub ClearLanes()
	Lane(0) = False : Lane(1) = False : Lane(2) = False : Lane(3) = False : Lane(4) = False
	LaneLights
End Sub

Function NextIdx()
	NextIdx = (City + 1) Mod 8
End Function

Sub ChargePortal(n)
	PortalCharge = PortalCharge + n
	If PortalCharge >= 4 Then LPortal.State = 2 Else LPortal.State = 1
End Sub

Sub LaneLights()
	LC.State = Abs(Lane(0)) : LL.State = Abs(Lane(1)) : LO.State = Abs(Lane(2)) : LA.State = Abs(Lane(3)) : LK.State = Abs(Lane(4))
End Sub

Sub RotateLanes(dir)
	If Not GameOn Then Exit Sub
	Dim t, i
	If dir > 0 Then
		t = Lane(4)
		For i = 4 To 1 Step -1 : Lane(i) = Lane(i - 1) : Next
		Lane(0) = t
	Else
		t = Lane(0)
		For i = 0 To 3 : Lane(i) = Lane(i + 1) : Next
		Lane(4) = t
	End If
	LaneLights
End Sub

'---------------------------------------------------------------- targets
Sub Comm1_Hit() : CommHit 0 : End Sub
Sub Comm2_Hit() : CommHit 1 : End Sub
Sub Comm3_Hit() : CommHit 2 : End Sub
Sub Comm4_Hit() : CommHit 3 : End Sub
Sub CommHit(i)
	PlaySound "sfx_target", 0, 0.6
	If Comm(i) Then AddScore 1200 : Exit Sub
	Comm(i) = True
	AddScore 3000
	If Comm(0) And Comm(1) And Comm(2) And Comm(3) Then
		Comm(0) = False : Comm(1) = False : Comm(2) = False : Comm(3) = False
		PlaySound "vo_crew_link", 0, 1
		ShowMessage "WILL // All four relays live. Crew linked!", 30
		RecruitCrew
		StartMultiball
	Else
		PlaySound "sfx_comm_relay", 0, 0.6
		ShowMessage "WILL // Relay " & (i + 1) & " live", 15
	End If
End Sub

Sub Gate1_Hit() : StreetGateHit 0 : End Sub
Sub Gate2_Hit() : StreetGateHit 1 : End Sub
Sub Gate3_Hit() : StreetGateHit 2 : End Sub
Sub Gate4_Hit() : StreetGateHit 3 : End Sub
Sub StreetGateHit(i)
	PlaySound "sfx_target", 0, 0.6
	If StreetGate(i) Then AddScore 1200 : Exit Sub
	StreetGate(i) = True
	AddScore 2400
	If Not Multiball Then ChargePortal 1
	If ChalKind(City) = 3 Then Advance 1, "STREET GATE"
	ChargeGate 1, "STREET GATE"
	If StreetGate(0) And StreetGate(1) And StreetGate(2) And StreetGate(3) Then
		AddScore 12000
		StreetGate(0) = False : StreetGate(1) = False : StreetGate(2) = False : StreetGate(3) = False
		PortalCharge = 4 : LPortal.State = 2
		OpenGate
	End If
End Sub

Sub WriterTag_Hit()
	PlaySound "sfx_spray_can", 0, 0.8
	If TagLit Then
		TagLit = False : LTag.State = 0
		AddScore 15000
		AdvanceMural "WRITER TAG"
	Else
		AddScore 2000
		AdvanceMural "TAG WALL"
	End If
End Sub

Sub Mural1_Hit() : MuralHit : End Sub
Sub Mural2_Hit() : MuralHit : End Sub
Sub MuralHit()
	PlaySound "sfx_spray_can", 0, 0.7
	If RallyT > 0 And RallyShot(4) Then RallyShotHit 4 : Exit Sub
	AdvanceMural "MURAL"
End Sub

Sub ShieldL1_Hit() : ShieldHit : End Sub
Sub ShieldL2_Hit() : ShieldHit : End Sub
Sub ShieldL3_Hit() : ShieldHit : End Sub
Sub ShieldR1_Hit() : ShieldHit : End Sub
Sub ShieldR2_Hit() : ShieldHit : End Sub
Sub ShieldR3_Hit() : ShieldHit : End Sub
Sub ShieldHit()
	AddScore 900
	PlaySound "sfx_shield_bounce", 0, 0.6
	ChargeShield 20
End Sub

Sub ShieldBar_Hit()
	AddScore 1500
	PlaySound "sfx_shield_bounce", 0, 0.8
End Sub

'---------------------------------------------------------------- Every Block Lit
Sub StartWizard()
	WizardT = 450
	BallSave = 150
	If BIP < 4 Then AddBalls 4 - BIP
	PlaySound "vo_multicity_worldwide_signal", 0, 1
	ShowMessage "EVERY BLOCK LIT! All eight cities on the signal - 3X", 50
End Sub

'---------------------------------------------------------------- 10 ms: flippers and the bird
Sub FastTick_Timer()
	FlipL_Set 0, LeftFlipper.CurrentAngle - LeftFlipper.StartAngle
	FlipR_Set 0, RightFlipper.CurrentAngle - RightFlipper.StartAngle
End Sub

'---------------------------------------------------------------- 100 ms
Sub Tick_Timer()
	Dim i
	T100 = T100 + 1
	' the street bird on the topper bobs, the responder van lights flash in alerts and multiball
	Bird_Set Sin(T100 * 0.21) * 6, Sin(T100 * 0.07) * 6
	If AlertT > 0 Or Multiball Then VanLightsVisible ((T100 Mod 4) < 2) Else VanLightsVisible True
	' scoops
	For i = 0 To 2
		If HoldT(i) > 0 Then
			HoldT(i) = HoldT(i) - 1
			If HoldT(i) = 0 Then
				Select Case i
					Case 0 : TowerVault.Kick 217, 8.3
					Case 1 : Fridge.Kick 141, 7.6
					Case 2 : Portal.Kick 226, 8.2
				End Select
				PlaySound "sfx_plunger", 0, 0.5
			End If
		End If
	Next
	' ramps and subways
	For i = 0 To 1
		If RampQ(i) > 0 Then
			RampT(i) = RampT(i) - 1
			If RampT(i) <= 0 Then
				If i = 0 Then RampLOut.CreateBall : RampLOut.Kick 197, 4.4 Else RampROut.CreateBall : RampROut.Kick 163, 4.4
				RampQ(i) = RampQ(i) - 1 : RampT(i) = 6
				RampDone i
			End If
		End If
		If SubQ(i) > 0 Then
			SubT(i) = SubT(i) - 1
			If SubT(i) <= 0 Then
				If i = 0 Then SubwayLOut.CreateBall : SubwayLOut.Kick 177, 4.7 Else SubwayROut.CreateBall : SubwayROut.Kick 2, 12.8
				SubQ(i) = SubQ(i) - 1 : SubT(i) = 6
				SubwayDone i
			End If
		End If
	Next
	' new balls for multiball come out of the Tower Vault
	If AddQ > 0 Then
		AddT = AddT - 1
		If AddT <= 0 Then
			AddBall.CreateBall : AddBall.Kick 200, 6
			BIP = BIP + 1 : AddQ = AddQ - 1 : AddT = 8
		End If
	End If
	If PendingServe Then
		ServeT = ServeT - 1
		If ServeT <= 0 Then PendingServe = False : ServeBall
	End If
	If BallSave > 0 Then BallSave = BallSave - 1
	If OrbitCool(0) > 0 Then OrbitCool(0) = OrbitCool(0) - 1
	If OrbitCool(1) > 0 Then OrbitCool(1) = OrbitCool(1) - 1
	If SkillT > 0 Then SkillT = SkillT - 1
	If GoldT > 0 Then
		GoldT = GoldT - 1
		If GoldT = 0 Then LSpray.State = 0
	End If
	If ShieldT > 0 Then
		ShieldT = ShieldT - 1
		If ShieldT = 0 Then ShieldBar.IsDropped = True : LShield.State = 0
	End If
	If WizardT > 0 Then WizardT = WizardT - 1
	If GameOn Then
		If ChalT > 0 And Not CityDone(City) Then
			ChalT = ChalT - 1
			If ChalT = 0 Then
				Prog = 0
				ShowMessage "TOO HOT! The heatwave resets - go again", 25
				ChalT = ChalLimit(City)
			End If
		End If
		If LitShot >= 0 Then
			LitShotT = LitShotT - 1
			If LitShotT <= 0 Then LitShot = (LitShot + 1) Mod 5 : LitShotT = 40 : ShotLights
		End If
		If AlertCool > 0 Then AlertCool = AlertCool - 1
		If AlertT > 0 Then
			AlertT = AlertT - 1
			If AlertT = 0 Then AlertMissed
		ElseIf AlertCool = 0 And RallyT = 0 And Not Multiball And BIP > 0 Then
			StartAlert 180, Int(Rnd * 5)
		End If
		If RallyT > 0 Then
			RallyT = RallyT - 1
			If RallyT = 0 Then
				ShowMessage "The rally scatters before the Sheriff arrives", 20
				EndRally
			End If
		End If
	End If
	If MsgT > 0 Then
		MsgT = MsgT - 1
		If MsgT = 0 Then UpdateDisplay
	End If
	' LED side walls: the Robins, the crest in alerts, the crew in multiball
	If LedT > 0 Then LedT = LedT - 1
	If T100 Mod 60 = 0 And LedT = 0 Then LedN = (LedN + 1) Mod 5
	If AlertT > 0 Then
		If (T100 Mod 6) < 3 Then LedSides "LED Emblem" Else LedSides LedRobins(LedN)
	ElseIf Multiball Or WizardT > 0 Then
		LedSides "LED Crew"
	Else
		LedSides LedRobins(LedN)
	End If
	If Not GameOn Then
		AttractT = AttractT + 1
		If AttractT Mod 80 = 0 Then ShowCity NextIdx()
		If AttractT Mod 5 = 0 Then
			Dim k : k = (AttractT \ 5) Mod 5
			LC.State = Abs(k = 0) : LL.State = Abs(k = 1) : LO.State = Abs(k = 2) : LA.State = Abs(k = 3) : LK.State = Abs(k = 4)
		End If
	End If
End Sub

Sub LedSides(img)
	If LedLeft.Image <> img Then LedLeft.Image = img : LedRight.Image = img
End Sub
