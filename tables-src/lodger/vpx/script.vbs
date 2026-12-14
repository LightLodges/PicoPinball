Randomize

'*****************************************************************************************
' LODGER PINBALL  -  Visual Pinball X 10.9 table script
' A four-flipper Pacific Northwest mystery pinball by Evo (Realitycraft).
' Core rules ported from the Lodger web table:
'  - Mirror Seals: Waterfall (Sheriff) ramp, Cedar Ridge (Timberline) ramp, the Cellar and Booth
'    hideaways, the Owl Cave, the Lockers, the Timber Study and the Waterfall crossing each give one
'    seal (once each). 3 seals light the lock at the Velvet Portal. Lock 2 balls for Mirror Multiball.
'  - When no lock is lit the Velvet Portal opens the Red Lodge for 30 s: the lodge curtains pop up,
'    the chair, lamp and statue score 25,000, and the Golden Pearl scores a 100,000 jackpot.
'  - Every 6th ramp starts Echoes of the Mill multiball (2 balls); ramps score jackpots in multiball.
'  - P-I-E lanes start Pie Time (double scoring for 20 s). The flippers move the lit lane letters.
'  - Meals edge target: Meals on Wheels (double scoring for 20 s).
'  - Owl drop bank lights the Owl Cave; curtain banks and the diner bank score bank bonuses.
'  - The bookshelf switch opens the bookshelf door to the Timber Study for 20 s.
'  - The Lockers target lights the locker kickback in the left outlane.
'  - Tracker and Whisperer targets together award an extra ball (once per game).
'  - 777 slot machine: a random award. Ball save 8 s once per ball.
' Flippers: both left flippers on the left key, both right flippers on the right key.
'*****************************************************************************************

Const BallsPerGame = 3
Const BallSaveTicks = 80
Const RampSpeed = 9            ' VPU per tick a ball must move up-table to ride a ramp

Dim GameOn, BallNum, Score, BIP, BallSave, SaveArmed, BonusX
Dim Seals, SealGot(7), LockLit, Locks, Multiball, MBQueue, MBT, MBKind
Dim RampCount, RampDone(2), LodgeT, PearlLit, PieT, MealsT, StudyT, LockerLit
Dim PieLit(2), OwlLit, ExtraBalls, ExtraGiven, TrackerHit, WhispererHit
Dim DinerDwell, LaneSpeed, LaneT, PendingServe, ServeT, MessageT, AttractT, StoryN, StudyHits(2)
Dim Holders, HoldT(4), HoldAngle(4), HoldSpeed(4)
Dim Exits, ExitQ(2), ExitT(2), ExitAngle(2), ExitSpeed(2)
Dim DropsLeft(3)

'---------------------------------------------------------------- setup
Sub Table1_Init()
	Holders = Array(Cellar, Booth, OwlCave, Portal, Locker)
	' kick vectors from the web table (Cellar, Booth, Owl Cave), the portal toward the right flipper,
	' the locker straight back up the left outlane
	SetHold 0, 205, 18 : SetHold 1, 219, 16 : SetHold 2, 166, 18 : SetHold 3, 162, 8 : SetHold 4, 0, 28
	Exits = Array(SheriffOut, TimberOut, RoadhouseOut)
	SetExit 0, 180, 8 : SetExit 1, 170, 8 : SetExit 2, 174, 8
	Dim i
	For i = 0 To 4 : HoldT(i) = 0 : Next
	For i = 0 To 2 : ExitQ(i) = 0 : ExitT(i) = 0 : Next
	GameOn = False : Score = 0 : BIP = 0 : StoryN = 0
	Locker.Enabled = False
	PopCurtains False
	ScoreText.Text = "LODGER PINBALL"
	InfoText.Text = "PRESS START"
	ResetLights
	PlaySound "ambient_pnw_forest", -1, 0.3
End Sub

Sub SetHold(i, a, s) : HoldAngle(i) = a : HoldSpeed(i) = s : End Sub
Sub SetExit(i, a, s) : ExitAngle(i) = a : ExitSpeed(i) = s : End Sub

Sub Table1_Exit()
	StopSound "bgm_noir_lodge" : StopSound "ambient_pnw_forest"
End Sub

Sub ResetLights()
	Dim l
	For Each l In Array(LSeal1, LSeal2, LSeal3, LLock, LLock1, LLock2, LPearl, LSheriff, LTimber, LRoadhouse, LP, LI, LE, _
		LCellar, LBooth, LOwlCave, LLocker, LExtraBall, LShootAgain, LJackpot, LPieTime, LStudy, LMeals)
		l.State = 0
	Next
End Sub

'---------------------------------------------------------------- keys
Sub Table1_KeyDown(ByVal keycode)
	If keycode = StartGameKey And Not GameOn Then StartGame
	If keycode = LeftFlipperKey Then
		LeftFlipper.RotateToEnd : LeftFlipper1.RotateToEnd
		PlaySound "flipper_up", 0, 0.5
		RotatePie -1
	End If
	If keycode = RightFlipperKey Then
		RightFlipper.RotateToEnd : RightFlipper1.RotateToEnd
		PlaySound "flipper_up", 0, 0.5
		RotatePie 1
	End If
	If keycode = PlungerKey Then Plunger.PullBack
	If keycode = LeftTiltKey Then Nudge 90, 2 : PlaySound "nudge", 0, 0.5
	If keycode = RightTiltKey Then Nudge 270, 2 : PlaySound "nudge", 0, 0.5
	If keycode = CenterTiltKey Then Nudge 0, 2 : PlaySound "nudge", 0, 0.5
End Sub

Sub Table1_KeyUp(ByVal keycode)
	If keycode = LeftFlipperKey Then
		LeftFlipper.RotateToStart : LeftFlipper1.RotateToStart
		PlaySound "flipper_down", 0, 0.4
	End If
	If keycode = RightFlipperKey Then
		RightFlipper.RotateToStart : RightFlipper1.RotateToStart
		PlaySound "flipper_down", 0, 0.4
	End If
	If keycode = PlungerKey Then
		Plunger.Fire
		PlaySound "plunger_release", 0, 0.8
	End If
End Sub

'---------------------------------------------------------------- game flow
Sub StartGame()
	Dim i
	GameOn = True : BallNum = 1 : Score = 0 : BonusX = 1
	Seals = 0 : LockLit = False : Locks = 0 : Multiball = False : MBQueue = 0
	RampCount = 0 : LodgeT = 0 : PearlLit = False : PieT = 0 : MealsT = 0 : StudyT = 0
	LockerLit = False : OwlLit = False : ExtraBalls = 0 : ExtraGiven = False
	TrackerHit = False : WhispererHit = False
	For i = 0 To 7 : SealGot(i) = False : Next
	For i = 0 To 2 : RampDone(i) = False : PieLit(i) = False : StudyHits(i) = False : Next
	ResetLights
	For i = 0 To 3 : ResetBank i : Next
	PopCurtains False
	ShelfDoor False
	Locker.Enabled = False
	SaveArmed = True
	StopSound "ambient_pnw_forest"
	PlaySound "bgm_noir_lodge", -1, 0.22
	PlaySound "owl_hoot", 0, 0.8
	ShowMessage "WELCOME TO LODGER", 30
	ServeBall
End Sub

Sub ServeBall()
	BallRelease.CreateBall
	BallRelease.Kick 180, 1
	BIP = BIP + 1
	PlaySound "recorder_click", 0, 0.6
	UpdateDisplay
End Sub

' a full plunge rides the hidden lane under the Pinecrest Diner: the ball reappears at the top of the
' shooter lane and is launched up to the arch at a speed set by the plunge
Sub ShooterRise_Hit()
	Dim v : v = -ActiveBall.VelY
	If v < 12 Then Exit Sub
	ShooterRise.DestroyBall
	LaneSpeed = v * 1.5
	If LaneSpeed > 60 Then LaneSpeed = 60
	If LaneSpeed < 42 Then LaneSpeed = 42
	LaneTop.CreateBall
	LaneTop.Kick 0, LaneSpeed
End Sub

' a weak shot falls back to the lane top and is relaunched
Sub LaneTop_Hit()
	LaneSpeed = 50
	LaneT = 4
End Sub

Sub LaneExit_Hit()
	If SaveArmed Then
		BallSave = BallSaveTicks
		SaveArmed = False
	End If
End Sub

Sub DinerReturn_Hit()
	DinerReturn.DestroyBall
	BallRelease.CreateBall
	BallRelease.Kick 180, 1
	PlaySound "diner_chime", 0, 0.5
End Sub

' the diner floor is a raised terrace that slopes back toward the four diner doors
Sub DinerSlope()
	Dim b, inDiner
	inDiner = False
	For Each b In GetBalls
		If b.X > 1398 And b.Y > 612 And b.Y < 1892 Then   ' x > 6.93, z -12.7..5.75 (Lodger units)
			inDiner = True
			b.VelX = b.VelX - 0.5
			If DinerDwell > 30 And b.VelX > -5 Then
				b.VelX = -11.8
				If b.Y > 1632 Then b.VelY = -2 Else b.VelY = 2
				DinerDwell = 10
			End If
		End If
	Next
	If inDiner Then DinerDwell = DinerDwell + 1 Else DinerDwell = 0
End Sub

Sub Drain_Hit()
	Drain.DestroyBall
	BIP = BIP - 1
	PlaySound "ball_drain", 0, 0.8
	If Not GameOn Then Exit Sub
	If BallSave > 0 Then
		BallSave = 0
		PlaySound "ball_save", 0, 0.9
		ShowMessage "BALL SAVED", 20
		PendingServe = True : ServeT = 10
		Exit Sub
	End If
	If BIP > 0 Then
		If Multiball And BIP = 1 Then EndMultiball
		Exit Sub
	End If
	If PendingServe Or MBQueue > 0 Or AnyRiding() Then Exit Sub
	EndOfBall
End Sub

Function AnyRiding()
	Dim i : AnyRiding = False
	For i = 0 To 2
		If ExitQ(i) > 0 Then AnyRiding = True
	Next
End Function

Sub EndOfBall()
	Dim bonus
	bonus = (Seals * 15000 + RampCount * 2000) * BonusX
	If bonus > 0 Then
		AddScore bonus
		ShowMessage "TOWN BONUS " & FormatNumber(bonus, 0), 25
	End If
	BonusX = 1
	PieT = 0 : MealsT = 0 : LodgeT = 0 : StudyT = 0
	LPieTime.State = 0 : LMeals.State = 0
	PopCurtains False
	ShelfDoor False
	SaveArmed = True
	If Multiball Then EndMultiball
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
		PendingServe = True : ServeT = 15
	End If
End Sub

Sub GameOver()
	GameOn = False
	StopSound "bgm_noir_lodge"
	PlaySound "ambient_pnw_forest", -1, 0.3
	PlaySound "sad_cry", 0, 0.6
	ShowMessage "GAME OVER - PRESS START", 0
	UpdateDisplay
End Sub

'---------------------------------------------------------------- scoring
Sub AddScore(pts)
	If Not GameOn Then Exit Sub
	Dim m : m = 1
	If PieT > 0 Then m = m * 2
	If MealsT > 0 Then m = m * 2
	Score = Score + pts * m
	UpdateDisplay
End Sub

Sub UpdateDisplay()
	ScoreText.Text = FormatNumber(Score, 0)
	If MessageT = 0 Then
		If GameOn Then
			InfoText.Text = "BALL " & BallNum & "  -  SEALS " & Seals & "/3  -  LOCKS " & Locks & "/2"
		Else
			InfoText.Text = "PRESS START"
		End If
	End If
End Sub

Sub ShowMessage(txt, ticks)
	InfoText.Text = txt
	MessageT = ticks
End Sub

' the next story clip from the web table, in order
Sub PlayStory()
	StoryN = StoryN + 1
	If StoryN > 12 Then StoryN = 1
	PlaySound "story_" & Right("0" & StoryN, 2), 0, 1
End Sub

'---------------------------------------------------------------- mirror seals, lock, multiball
Sub AwardSeal(i, label)
	If SealGot(i) Or Seals >= 3 Or Multiball Then Exit Sub
	SealGot(i) = True
	Seals = Seals + 1
	PlaySound "diner_chime", 0, 0.85
	If Seals = 1 Then LSeal1.State = 1
	If Seals = 2 Then LSeal2.State = 1
	If Seals = 3 Then
		LSeal3.State = 1
		LockLit = True : LLock.State = 2
		PlaySound "vo_its_locked", 0, 1
		ShowMessage "MIRROR LOCK LIT - SHOOT THE VELVET PORTAL", 30
	Else
		ShowMessage "MIRROR SEAL " & Seals & "/3 - " & label, 25
		PlayStory
	End If
End Sub

Sub Portal_Hit()
	AddScore 5000
	PlaySound "electric_zap", 0, 0.7
	If LockLit And Not Multiball Then
		LockLit = False : LLock.State = 0
		Portal.DestroyBall
		BIP = BIP - 1
		Locks = Locks + 1
		If Locks = 1 Then LLock1.State = 1
		Seals = 0 : LSeal1.State = 0 : LSeal2.State = 0 : LSeal3.State = 0
		Dim i : For i = 0 To 7 : SealGot(i) = False : Next
		If Locks >= 2 Then
			StartMultiball 2, "MIRROR MULTIBALL!"
			PlaySound "vo_mirror_twin", 0, 1
		Else
			PlaySound "vo_its_locked", 0, 1
			ShowMessage "BALL LOCKED IN THE MIRROR", 25
			PendingServe = True : ServeT = 10
		End If
		Exit Sub
	End If
	If LodgeT = 0 And Not Multiball Then
		LodgeT = 300
		PearlLit = True : LPearl.State = 2
		PopCurtains True
		PlaySound "vinyl_crackle", 0, 0.7
		PlaySound "bgm_roadhouse_stage", 0, 0.3
		ShowMessage "THE RED LODGE IS OPEN", 30
	End If
	Hold 3
End Sub

Sub StartMultiball(balls, label)
	Multiball = True
	Locks = 0 : LLock1.State = 0 : LLock2.State = 0
	LJackpot.State = 2
	PlaySound "tv_static", 0, 0.7
	ShowMessage label, 40
	MBQueue = balls : MBT = 8
	If label = "MIRROR MULTIBALL!" Then
		PendingServe = True : ServeT = 4   ' the locked ball's replacement
		MBQueue = 1
	End If
	BallSave = BallSaveTicks
End Sub

Sub EndMultiball()
	Multiball = False
	LJackpot.State = 0
	UpdateDisplay
End Sub

Sub Jackpot(pts)
	AddScore pts
	PlaySound "jackpot_fanfare", 0, 0.9
	PlaySound "vo_big_jackpots", 0, 1
	ShowMessage "JACKPOT " & FormatNumber(pts, 0), 20
End Sub

'---------------------------------------------------------------- ramps
Sub SheriffIn_Hit() : RideRamp SheriffIn, 0, "WATERFALL RAMP", LSheriff : End Sub
Sub TimberIn_Hit() : RideRamp TimberIn, 1, "CEDAR RIDGE RAMP", LTimber : End Sub
Sub RoadhouseIn_Hit() : RideRamp RoadhouseIn, 2, "ROADHOUSE STAGE", LRoadhouse : End Sub

Sub RideRamp(trig, idx, label, lt)
	If ActiveBall.VelY > -RampSpeed Then Exit Sub
	trig.DestroyBall
	ExitQ(idx) = ExitQ(idx) + 1
	ExitT(idx) = 15
	RampCount = RampCount + 1
	AddScore 10000
	PlaySound "slot_spin", 0, 0.4
	lt.State = 1
	If idx = 0 Then AwardSeal 0, label
	If idx = 1 Then AwardSeal 1, label
	If Multiball Then Jackpot 50000
	If Not Multiball And RampCount Mod 6 = 0 Then
		StartMultiball 1, "ECHOES OF THE MILL MULTIBALL!"
	Else
		ShowMessage label, 18
	End If
End Sub

'---------------------------------------------------------------- hideaways, owl cave, locker
Sub Cellar_Hit() : Hold 0 : AddScore 8000 : LCellar.State = 1 : AwardSeal 2, "CELLAR HIDEAWAY" : End Sub
Sub Booth_Hit() : Hold 1 : AddScore 8000 : LBooth.State = 1 : AwardSeal 3, "DINER HIDEAWAY" : End Sub
Sub OwlCave_Hit()
	Hold 2
	PlaySound "owl_hoot", 0, 0.9
	If OwlLit Then
		OwlLit = False : LOwlCave.State = 0
		AddScore 50000
		AwardSeal 4, "OWL CAVE"
	Else
		AddScore 8000
	End If
End Sub

Sub Hold(i)
	HoldT(i) = 9
	PlaySound "drop_target", 0, 0.5
End Sub

Sub Locker_Hit()
	' kickback: the locker sends the ball back up the left outlane
	LockerLit = False : LLocker.State = 0
	Locker.Enabled = False
	HoldT(4) = 3
	PlaySound "electric_zap", 0, 0.8
	ShowMessage "LOCKER KICKBACK", 15
End Sub

'---------------------------------------------------------------- bumpers, slings
Sub BumperPine_Hit() : Bump 1500 : End Sub
Sub BumperCedar_Hit() : Bump 1500 : End Sub
Sub BumperStump_Hit() : Bump 1500 : End Sub
Sub CoilWest_Hit() : Bump 2500 : PlaySound "electric_zap", 0, 0.4 : End Sub
Sub CoilEast_Hit() : Bump 2500 : PlaySound "electric_zap", 0, 0.4 : End Sub
Sub BumperEspresso_Hit() : Bump 3500 : End Sub
Sub BumperBurger_Hit() : Bump 3500 : End Sub
Sub BumperBooth_Hit() : Bump 3500 : End Sub
Sub BumperStudyLamp_Hit() : Bump 3500 : End Sub
Sub Bump(pts)
	AddScore pts
	PlaySound "bumper_hit", 0, 0.7
End Sub
Sub LeftSlingShot_Slingshot() : AddScore 500 : PlaySound "slingshot", 0, 0.7 : End Sub
Sub RightSlingShot_Slingshot() : AddScore 500 : PlaySound "slingshot", 0, 0.7 : End Sub
Sub LeftWallSling_Slingshot() : AddScore 500 : PlaySound "slingshot", 0, 0.7 : End Sub

'---------------------------------------------------------------- drop banks
' bank 0 = left curtains, 1 = right curtains, 2 = diner (pie / tart / special), 3 = owls
Sub DropCurtainL1_Hit() : DropHit DropCurtainL1, 0 : End Sub
Sub DropCurtainL2_Hit() : DropHit DropCurtainL2, 0 : End Sub
Sub DropCurtainL3_Hit() : DropHit DropCurtainL3, 0 : End Sub
Sub DropCurtainR1_Hit() : DropHit DropCurtainR1, 1 : End Sub
Sub DropCurtainR2_Hit() : DropHit DropCurtainR2, 1 : End Sub
Sub DropPie_Hit() : DropHit DropPie, 2 : End Sub
Sub DropTart_Hit() : DropHit DropTart, 2 : End Sub
Sub DropSpecial_Hit() : DropHit DropSpecial, 2 : End Sub
Sub DropOwl1_Hit() : DropHit DropOwl1, 3 : End Sub
Sub DropOwl2_Hit() : DropHit DropOwl2, 3 : End Sub
Sub DropOwl3_Hit() : DropHit DropOwl3, 3 : End Sub
Sub PopCurtainBL_Hit() : PopHit PopCurtainBL : End Sub
Sub PopCurtainBR_Hit() : PopHit PopCurtainBR : End Sub
Sub PopCurtainFR_Hit() : PopHit PopCurtainFR : End Sub

Sub DropHit(t, bank)
	SetDrop t, True
	AddScore 2000
	PlaySound "drop_target", 0, 0.7
	DropsLeft(bank) = DropsLeft(bank) - 1
	If DropsLeft(bank) <= 0 Then
		Select Case bank
			Case 0, 1
				AddScore 20000 : ShowMessage "CURTAINS DOWN", 18
			Case 2
				AddScore 20000 : ShowMessage "DINNER TO GO", 18 : PlaySound "vo_dinner_to_go", 0, 1
			Case 3
				OwlLit = True : LOwlCave.State = 2
				AddScore 15000 : ShowMessage "OWL CAVE IS LIT", 20 : PlaySound "owl_hoot", 0, 1
		End Select
		ResetBank bank
	End If
End Sub

Sub ResetBank(bank)
	Select Case bank
		Case 0 : DropsLeft(0) = 3 : SetDrop DropCurtainL1, False : SetDrop DropCurtainL2, False : SetDrop DropCurtainL3, False
		Case 1 : DropsLeft(1) = 2 : SetDrop DropCurtainR1, False : SetDrop DropCurtainR2, False
		Case 2 : DropsLeft(2) = 3 : SetDrop DropPie, False : SetDrop DropTart, False : SetDrop DropSpecial, False
		Case 3 : DropsLeft(3) = 3 : SetDrop DropOwl1, False : SetDrop DropOwl2, False : SetDrop DropOwl3, False
	End Select
End Sub

Sub PopCurtains(up)
	SetDrop PopCurtainBL, Not up : SetDrop PopCurtainBR, Not up : SetDrop PopCurtainFR, Not up
End Sub

Sub PopHit(t)
	SetDrop t, True
	AddScore 10000
	PlaySound "drop_target", 0, 0.7
End Sub

'---------------------------------------------------------------- red lodge furniture and the golden pearl
Sub Chair_Hit() : Furniture : End Sub
Sub Lamp_Hit() : Furniture : End Sub
Sub Statue_Hit() : Furniture : End Sub
Sub Furniture()
	If LodgeT > 0 Then
		AddScore 25000
		PlaySound "vinyl_crackle", 0, 0.6
	Else
		AddScore 1000
	End If
End Sub

Sub GoldenPearl_Hit()
	If PearlLit Then
		PearlLit = False : LPearl.State = 0
		PlaySound "vo_golden_pearl", 0, 1
		Jackpot 100000
	End If
End Sub

'---------------------------------------------------------------- lanes
Sub LaneP_Hit() : Pie 0 : End Sub
Sub LaneI_Hit() : Pie 1 : End Sub
Sub LaneE_Hit() : Pie 2 : End Sub
Sub Pie(i)
	AddScore 1000
	PlaySound "diner_chime", 0, 0.4
	PieLit(i) = True
	PieLights
	If PieLit(0) And PieLit(1) And PieLit(2) Then
		PieLit(0) = False : PieLit(1) = False : PieLit(2) = False
		PieLights
		PieT = 200 : LPieTime.State = 2
		If BonusX < 5 Then BonusX = BonusX + 1
		ShowMessage "PIE TIME - DOUBLE SCORING", 25
		PlaySound "jackpot_fanfare", 0, 0.6
	End If
End Sub
Sub PieLights()
	LP.State = Abs(PieLit(0)) : LI.State = Abs(PieLit(1)) : LE.State = Abs(PieLit(2))
End Sub
Sub RotatePie(dir)
	If Not GameOn Then Exit Sub
	Dim a, b, c
	a = PieLit(0) : b = PieLit(1) : c = PieLit(2)
	If dir > 0 Then
		PieLit(0) = c : PieLit(1) = a : PieLit(2) = b
	Else
		PieLit(0) = b : PieLit(1) = c : PieLit(2) = a
	End If
	PieLights
End Sub

Sub Millrace_Hit() : AddScore 5000 : PlaySound "slot_spin", 0, 0.3 : End Sub
Sub UpperClue_Hit() : AddScore 5500 : PlaySound "recorder_click", 0, 0.5 : End Sub
Sub SlotLane_Hit() : AddScore 1000 : End Sub

'---------------------------------------------------------------- stand-up targets
Sub Sawmill_Hit() : Std 5500 : End Sub
Sub BookshelfSwitch_Hit()
	Std 6500
	ShelfDoor True
	StudyT = 200 : LStudy.State = 2
	ShowMessage "THE BOOKSHELF OPENS - TIMBER STUDY", 25
End Sub
Sub LodgeDeskBell_Hit() : Std 6000 : PlaySound "diner_chime", 0, 0.6 : End Sub
Sub Jukebox_Hit() : Std 5000 : PlaySound "bgm_dreamy_jukebox", 0, 0.25 : End Sub
Sub Lockers_Hit()
	Std 12000
	LockerLit = True : LLocker.State = 1
	Locker.Enabled = True
	AwardSeal 5, "LOCKERS"
End Sub
Sub BonusBell_Hit()
	Std 9000
	BumpBonusX
End Sub
Sub BumpBonusX()
	If BonusX < 5 Then BonusX = BonusX + 1
End Sub
Sub GottaLight_Hit() : Std 12000 : PlaySound "vo_gotta_light", 0, 1 : End Sub
Sub WelcomeSign_Hit() : Std 7500 : End Sub
Sub Percolator_Hit() : Std 8500 : PlaySound "vo_coffee_hot", 0, 1 : End Sub
Sub WhiteHorse_Hit() : Std 15000 : End Sub
Sub Football_Hit() : Std 12000 : End Sub
Sub Border_Hit() : Std 14000 : AwardSeal 7, "WATERFALL CROSSING" : End Sub
Sub CedarLog_Hit() : Std 10000 : End Sub
Sub Diary_Hit() : Std 10000 : End Sub
Sub Donut_Hit() : Std 10000 : End Sub
Sub Letter_Hit() : Std 5500 : End Sub
Sub Railcar_Hit() : Std 10000 : PlaySound "slot_spin", 0, 0.3 : End Sub
Sub MealsEdge_Hit()
	Std 12000
	MealsT = 200 : LMeals.State = 2
	PlaySound "vo_meals_wheels", 0, 1
	ShowMessage "MEALS ON WHEELS - DOUBLE SCORING", 25
End Sub
Sub SlotMachine_Hit()
	Dim r : r = Int(Rnd * 4)
	PlaySound "slot_spin", 0, 0.8
	Select Case r
		Case 0 : Std 8000 : ShowMessage "777 - 8,000", 15
		Case 1 : Std 77700 : ShowMessage "777 - JACKPOT 77,700", 20 : PlaySound "jackpot_fanfare", 0, 0.7
		Case 2 : Std 8000 : BumpBonusX : ShowMessage "777 - BONUS X", 15
		Case 3 : Std 8000 : OwlLit = True : LOwlCave.State = 2 : ShowMessage "777 - OWL CAVE LIT", 15
	End Select
End Sub
Sub SlotLedger_Hit() : Std 16000 : End Sub
Sub SlotToken_Hit() : Std 16000 : End Sub
Sub RoadhouseBooth_Hit() : Std 12000 : End Sub
Sub Tracker_Hit() : Std 15000 : TrackerHit = True : CheckExtra : End Sub
Sub Whisperer_Hit() : Std 15000 : WhispererHit = True : CheckExtra : End Sub
Sub CheckExtra()
	If TrackerHit And WhispererHit And Not ExtraGiven Then
		ExtraGiven = True
		ExtraBalls = ExtraBalls + 1 : LShootAgain.State = 1
		PlaySound "jackpot_fanfare", 0, 0.8
		ShowMessage "EXTRA BALL!", 25
	ElseIf TrackerHit Or WhispererHit Then
		If Not ExtraGiven Then LExtraBall.State = 2
	End If
End Sub
Sub DinerOrderPad_Hit() : Std 16000 : End Sub
Sub DinerPieSafe_Hit() : Std 16000 : End Sub
Sub DinerEnvelope_Hit() : Std 16000 : End Sub
Sub DinerCounter_Hit() : Std 14000 : End Sub
Sub DinerMenu_Hit() : Std 8500 : End Sub
Sub DinerPlate_Hit() : Std 9000 : End Sub
Sub DinerStool1_Hit() : Std 8000 : End Sub
Sub DinerSign_Hit() : Std 9500 : End Sub
Sub DinerPhone_Hit() : Std 10000 : PlaySound "phone_sheriff_" & (Int(Rnd * 4) + 1), 0, 1 : End Sub
Sub DinerStool2_Hit() : Std 8000 : End Sub
Sub StudyMap_Hit() : Study 0, 20000 : End Sub
Sub StudyKey_Hit() : Study 1, 20000 : End Sub
Sub StudyFolio_Hit() : Study 2, 25000 : End Sub
Sub Study(i, pts)
	Std pts
	StudyHits(i) = True
	If StudyHits(0) And StudyHits(1) And StudyHits(2) Then AwardSeal 6, "TIMBER STUDY"
End Sub
Sub CoffeeCup_Hit() : Std 10000 : PlaySound "vo_coffee_hot", 0, 1 : End Sub
Sub Mystery_Hit() : Std 7500 : PlaySound "tv_static", 0, 0.5 : End Sub
Sub Stoplight_Hit() : Std 5000 : End Sub

Sub Std(pts)
	AddScore pts
	PlaySound "drop_target", 0, 0.5
End Sub

'---------------------------------------------------------------- the 100 ms tick
' the web table's own drop targets and curtains sink with their VPX targets
Sub SetDrop(t, down)
	t.IsDropped = down
	If down Then DropVis t.Name, -80 Else DropVis t.Name, 0
End Sub

' the bookshelf door swings open on its hinge
Sub ShelfDoor(open)
	BookshelfDoor.IsDropped = open
	If open Then Shelf_Set 0, -75 Else Shelf_Set 0, 0
End Sub

' the web flippers follow the VPX flippers; the ceiling fan turns
Dim FanA
Sub FastTick_Timer()
	FlipL_Set 0, LeftFlipper.CurrentAngle - LeftFlipper.StartAngle
	FlipR_Set 0, RightFlipper.CurrentAngle - RightFlipper.StartAngle
	FlipL1_Set 0, LeftFlipper1.CurrentAngle - LeftFlipper1.StartAngle
	FlipR1_Set 0, RightFlipper1.CurrentAngle - RightFlipper1.StartAngle
	If LodgeT > 0 Then FanA = FanA + 3 Else FanA = FanA + 0.8
	If FanA >= 360 Then FanA = FanA - 360
	Fan_Set 0, FanA
End Sub

Sub Tick_Timer()
	Dim i
	For i = 0 To 4
		If HoldT(i) > 0 Then
			HoldT(i) = HoldT(i) - 1
			If HoldT(i) = 0 Then
				Holders(i).Kick HoldAngle(i), HoldSpeed(i)
				PlaySound "plunger_release", 0, 0.5
			End If
		End If
	Next
	For i = 0 To 2
		If ExitQ(i) > 0 Then
			ExitT(i) = ExitT(i) - 1
			If ExitT(i) <= 0 Then
				Exits(i).CreateBall
				Exits(i).Kick ExitAngle(i), ExitSpeed(i)
				ExitQ(i) = ExitQ(i) - 1
				ExitT(i) = 6
			End If
		End If
	Next
	If MBQueue > 0 Then
		MBT = MBT - 1
		If MBT <= 0 Then
			Portal.CreateBall
			Portal.Kick 162, 8
			BIP = BIP + 1
			MBQueue = MBQueue - 1
			MBT = 8
		End If
	End If
	DinerSlope
	If LaneT > 0 Then
		LaneT = LaneT - 1
		If LaneT = 0 Then LaneTop.Kick 0, LaneSpeed
	End If
	If PendingServe Then
		ServeT = ServeT - 1
		If ServeT <= 0 Then
			PendingServe = False
			ServeBall
		End If
	End If
	If BallSave > 0 Then BallSave = BallSave - 1
	If LodgeT > 0 Then
		LodgeT = LodgeT - 1
		If LodgeT = 0 Then
			PopCurtains False
			PearlLit = False : LPearl.State = 0
		End If
	End If
	If PieT > 0 Then
		PieT = PieT - 1
		If PieT = 0 Then LPieTime.State = 0
	End If
	If MealsT > 0 Then
		MealsT = MealsT - 1
		If MealsT = 0 Then LMeals.State = 0
	End If
	If StudyT > 0 Then
		StudyT = StudyT - 1
		If StudyT = 0 Then
			ShelfDoor False
			LStudy.State = 0
		End If
	End If
	If MessageT > 0 Then
		MessageT = MessageT - 1
		If MessageT = 0 Then UpdateDisplay
	End If
	If Not GameOn Then Attract
End Sub

' slow attract show (no strobing)
Sub Attract()
	AttractT = AttractT + 1
	If AttractT Mod 5 = 0 Then
		Dim k : k = (AttractT \ 5) Mod 3
		LSeal1.State = Abs(k = 0) : LSeal2.State = Abs(k = 1) : LSeal3.State = Abs(k = 2)
	End If
End Sub
