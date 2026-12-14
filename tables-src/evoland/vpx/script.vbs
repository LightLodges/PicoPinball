Option Explicit
Randomize

'*****************************************************************************************
' EVOLAND  -  Visual Pinball X 10.9 table script
' A sunlit wide-body theme park pinball by Evo (Realitycraft).
' Rules ported from the Evoland web table:
'  - 18 rides: hit each one to ride it. Ride all 18 to become Grand Park Champion.
'  - Coasters (Sky-Wing, Leviathan, Cloudburst, Hyper-Horizon) and the two train tunnels
'    carry the ball along their track and return it to the playfield.
'  - Light E-V-O to light the lock at the Mirage Funhouse. Lock 2 balls for 3-ball multiball.
'    During multiball every coaster scores a jackpot; the Manor scores the super jackpot.
'  - Clear a drop-target bank for a bonus. Clear both banks to light the extra ball.
'  - Skill shot: launch into the blinking V lane.
'  - Ball save for 8 seconds after each launch.
' Flippers: both left flippers on the left key, both right flippers on the right key.
'*****************************************************************************************

Const BallsPerGame = 3
Const BallSaveTicks = 80        ' 8 s at 100 ms per tick
Const SkillTicks = 45           ' 4.5 s skill shot window
Const RideSpeed = 9             ' how fast (VPU per tick) a ball must move up-table to ride a coaster

Dim GameOn, BallNum, Score, BIP, Locked, LockLit, Multiball, ExtraBalls, ExtraLit
Dim BallSave, SaveArmed, SkillT, BonusX, RideCount, ChampionDone
Dim Ridden(17), RideName(17), RideVO(17), RideFX(17), RideLight(17), RidePts(17)
Dim Holders, HoldT(7), HoldAngle(7), HoldSpeed(7), HoldIsLock(7)
Dim Exits, ExitQ(6), ExitT(6), ExitAngle(6), ExitSpeed(6)
Dim LettersLit(2), DropsLeft(1), PendingServe, ServeT, MBQueue, MBT, MessageT, AttractT

'---------------------------------------------------------------- ride table
Sub DefRide(i, nm, vo, fx, lt, pts)
	RideName(i) = nm : RideVO(i) = vo : RideFX(i) = fx : Set RideLight(i) = lt : RidePts(i) = pts
End Sub

Sub InitRides()
	DefRide 0, "SKY-WING COASTER", "vo_hit_wing", "ride_coaster_wing", LWing, 5000
	DefRide 1, "LEVIATHAN RAPIDS", "vo_hit_water", "water_rush", LWater, 5500
	DefRide 2, "CLOUDBURST FLYER", "vo_hit_suspended", "ride_coaster_suspended", LSusp, 6500
	DefRide 3, "HYPER-HORIZON LOOP", "vo_hit_hyper", "ride_coaster_hyper", LHyper, 7500
	DefRide 4, "GRAND CAROUSEL", "vo_hit_carousel", "carousel_chime", LCarousel, 3000
	DefRide 5, "WHIRLWIND STAR", "vo_hit_whirlwind", "ride_whirlwind", LWhirlwind, 3000
	DefRide 6, "PHANTOM CREST MANOR", "vo_hit_manor", "spooky_manor", LManor, 7500
	DefRide 7, "MIRAGE FUNHOUSE", "vo_hit_funhouse", "funhouse_spring", LFunhouse, 5000
	DefRide 8, "GRAND BLVD CAR RIDE", "vo_hit_car", "car_ride", LCarRide, 5000
	DefRide 9, "SKY-PLUNGE DROP TOWER", "vo_hit_droptower", "drop_tower", LDropTower, 6000
	DefRide 10, "STARLIGHT FERRIS WHEEL", "vo_hit_ferris", "ride_ferris", LFerris, 4500
	DefRide 11, "NEPTUNE'S LOG FLUME", "vo_hit_logflume", "ride_log_flume", LLogFlume, 5000
	DefRide 12, "ASTRO-SPINNER BUMPER CARS", "vo_hit_bumpercars", "ride_bumper_cars", LBumperCars, 3000
	DefRide 13, "TREETOP MONORAIL", "vo_hit_monorail", "ride_monorail", LMonorail, 4500
	DefRide 14, "LAGOON SWING SHIP", "vo_hit_swingship", "ride_swing_ship", LSwingShip, 4000
	DefRide 15, "COMET SCRAMBLER", "vo_hit_scrambler", "ride_scrambler", LScrambler, 3500
	DefRide 16, "SAFARI BOAT CRUISE", "vo_hit_safari", "ride_safari_boat", LSafari, 4800
	DefRide 17, "AURORA FIREWORKS TOWER", "vo_hit_aurora", "ride_aurora_tower", LAurora, 6000
End Sub

' Holding kickers: index, kicker, hold ticks, kick angle (deg, 0 = up), kick speed
Sub InitHolders()
	Holders = Array(Manor, Funhouse, DropTower, FerrisWheel, LogFlume, Monorail, Safari, Aurora)
	SetHold 0, 176, 8 : SetHold 1, 193, 6 : SetHold 2, 172, 7 : SetHold 3, 16, 19
	SetHold 4, 242, 15 : SetHold 5, 351, 21 : SetHold 6, 228, 14 : SetHold 7, 289, 11
	Dim i : For i = 0 To 7 : HoldT(i) = 0 : Next
End Sub
Sub SetHold(i, a, s)
	HoldAngle(i) = a : HoldSpeed(i) = s
End Sub

' Exit kickers for coasters and train tunnels
Sub InitExits()
	Exits = Array(CoasterWingOut, CoasterWaterOut, CoasterSuspOut, CoasterHyperOut, TunnelEastOut, TunnelWestOut, MonorailOut)
	SetExit 0, 178, 10 : SetExit 1, 182, 10 : SetExit 2, 201, 9 : SetExit 3, 158, 9
	SetExit 4, 178, 9 : SetExit 5, 169, 9 : SetExit 6, 350, 13
	Dim i : For i = 0 To 6 : ExitQ(i) = 0 : ExitT(i) = 0 : Next
End Sub
Sub SetExit(i, a, s)
	ExitAngle(i) = a : ExitSpeed(i) = s
End Sub

'---------------------------------------------------------------- table start
Sub Table1_Init()
	InitRides : InitHolders : InitExits
	GameOn = False : Score = 0 : BIP = 0 : AttractT = 0
	ScoreText.Text = "EVOLAND"
	InfoText.Text = "PRESS START"
	Bumper1L.State = 1 : Bumper2L.State = 1 : Bumper3L.State = 1
	PlaySound "park_ambience", -1, 0.25
	ResetLights
End Sub

Sub Table1_Exit()
	StopSound "evoland_theme"
	StopSound "park_ambience"
End Sub

Sub ResetLights()
	Dim i
	For i = 0 To 17 : RideLight(i).State = 0 : Next
	LE.State = 0 : LV.State = 0 : LO.State = 0
	LLock.State = 0 : LJackpot.State = 0 : LExtraBall.State = 0 : LShootAgain.State = 0
End Sub

'---------------------------------------------------------------- keys
Sub Table1_KeyDown(ByVal keycode)
	If keycode = StartGameKey And Not GameOn Then StartGame
	If keycode = LeftFlipperKey Then
		LeftFlipper.RotateToEnd : LeftFlipper1.RotateToEnd
		PlaySound "flipper", 0, 0.5
		RotateLanes -1
	End If
	If keycode = RightFlipperKey Then
		RightFlipper.RotateToEnd : RightFlipper1.RotateToEnd
		PlaySound "flipper", 0, 0.5
		RotateLanes 1
	End If
	If keycode = PlungerKey Then Plunger.PullBack
	If keycode = LeftTiltKey Then Nudge 90, 2
	If keycode = RightTiltKey Then Nudge 270, 2
	If keycode = CenterTiltKey Then Nudge 0, 2
End Sub

Sub Table1_KeyUp(ByVal keycode)
	If keycode = LeftFlipperKey Then LeftFlipper.RotateToStart : LeftFlipper1.RotateToStart
	If keycode = RightFlipperKey Then RightFlipper.RotateToStart : RightFlipper1.RotateToStart
	If keycode = PlungerKey Then
		Plunger.Fire
		PlaySound "plunger", 0, 0.8
	End If
End Sub

Sub LeftFlipper_Collide(parm) : PlaySound "flipper_hit", 0, 0.5 : End Sub
Sub RightFlipper_Collide(parm) : PlaySound "flipper_hit", 0, 0.5 : End Sub

'---------------------------------------------------------------- game flow
Sub StartGame()
	Dim i
	GameOn = True : BallNum = 1 : Score = 0 : Locked = 0 : LockLit = False : Multiball = False
	ExtraBalls = 0 : ExtraLit = False : BonusX = 1 : RideCount = 0 : ChampionDone = False
	For i = 0 To 17 : Ridden(i) = False : Next
	For i = 0 To 2 : LettersLit(i) = False : Next
	ResetLights
	ResetDrops 0 : ResetDrops 1
	SaveArmed = True
	StopSound "park_ambience"
	PlaySound "evoland_theme", -1, 0.22
	PlaySound "vo_welcome", 0, 1
	ShowMessage "WELCOME TO EVOLAND", 30
	ServeBall
End Sub

Sub ServeBall()
	BallRelease.CreateBall
	BallRelease.Kick 180, 1
	BIP = BIP + 1
	PlaySound "ball_clack", 0, 0.6
	SkillT = 0 : BallSave = 0
	LV.BlinkPattern = "10" : LV.State = 2
	UpdateDisplay
End Sub

Sub LaneExit_Hit()
	' ball leaving the plunger lane: start ball save (once per ball) and the skill shot window
	If SaveArmed Then
		BallSave = BallSaveTicks
		SaveArmed = False
	End If
	If SkillT = 0 Then SkillT = SkillTicks
End Sub

Sub Drain_Hit()
	Drain.DestroyBall
	BIP = BIP - 1
	PlaySound "ball_clack", 0, 0.8
	If Not GameOn Then Exit Sub
	If BallSave > 0 Then
		BallSave = 0
		PlaySound "vo_ball_saved", 0, 1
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
	For i = 0 To 6
		If ExitQ(i) > 0 Then AnyRiding = True
	Next
End Function

Sub EndOfBall()
	Dim bonus
	bonus = (RideCount * 1000) * BonusX
	If bonus > 0 Then
		AddScore bonus
		ShowMessage "PARK BONUS " & FormatNumber(bonus, 0), 25
	End If
	BonusX = 1
	SaveArmed = True
	If Multiball Then EndMultiball
	If ExtraBalls > 0 Then
		ExtraBalls = ExtraBalls - 1
		LShootAgain.State = Abs(ExtraBalls > 0)
		PlaySound "vo_lets_ride", 0, 1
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
	StopSound "evoland_theme"
	PlaySound "park_ambience", -1, 0.25
	PlaySound "crowd_cheer", 0, 0.7
	ShowMessage "GAME OVER - PRESS START", 0
	UpdateDisplay
End Sub

'---------------------------------------------------------------- scoring and display
Sub AddScore(pts)
	If GameOn Then Score = Score + pts
	UpdateDisplay
End Sub

Sub UpdateDisplay()
	ScoreText.Text = FormatNumber(Score, 0)
	If MessageT = 0 Then
		If GameOn Then
			InfoText.Text = "BALL " & BallNum & "  -  RIDES " & RideCount & "/18"
		Else
			InfoText.Text = "PRESS START"
		End If
	End If
End Sub

Sub ShowMessage(txt, ticks)
	InfoText.Text = txt
	MessageT = ticks
End Sub

' A ride is hit: points, its sound, and the first time, the ride is collected
Sub Ride(i)
	If Not GameOn Then Exit Sub
	AddScore RidePts(i)
	PlaySound RideFX(i), 0, 0.7
	If Not Ridden(i) Then
		Ridden(i) = True
		RideCount = RideCount + 1
		RideLight(i).State = 1
		PlaySound RideVO(i), 0, 1
		ShowMessage RideName(i), 25
		If RideCount = 18 And Not ChampionDone Then ParkChampion
	End If
End Sub

Sub ParkChampion()
	Dim i
	ChampionDone = True
	AddScore 250000
	PlaySound "vo_park_champion", 0, 1
	PlaySound "firework", 0, 0.8
	ShowMessage "GRAND PARK CHAMPION!", 50
	' start the next lap of the park
	For i = 0 To 17 : Ridden(i) = False : RideLight(i).State = 0 : Next
	RideCount = 0 : ChampionDone = False
End Sub

'---------------------------------------------------------------- bumpers, slings, targets
Sub Bumper1_Hit() : Bump : End Sub
Sub Bumper2_Hit() : Bump : End Sub
Sub Bumper3_Hit() : Bump : End Sub
Sub Bump()
	AddScore 750
	PlaySound "bumper", 0, 0.7
End Sub
Sub BumperCars_Hit()
	PlaySound "bumper", 0, 0.5
	Ride 12
End Sub

Sub LeftSlingShot_Slingshot() : AddScore 100 : PlaySound "slingshot", 0, 0.7 : End Sub
Sub RightSlingShot_Slingshot() : AddScore 100 : PlaySound "slingshot", 0, 0.7 : End Sub

Sub ShopSouvenir_Hit() : Shop 1500 : End Sub
Sub ShopCandy_Hit() : Shop 1500 : End Sub
Sub ShopArcade_Hit() : Shop 1500 : End Sub
Sub ShopIceCream_Hit() : Shop 1500 : End Sub
Sub ShopPhoto_Hit()
	Shop 2000
	CollectExtra
End Sub
Sub Shop(pts)
	AddScore pts
	PlaySound "shop_chime", 0, 0.7
End Sub

Sub SwingShip_Hit() : Ride 14 : End Sub
Sub Scrambler_Hit() : Ride 15 : End Sub
Sub CarRide_Hit() : Ride 8 : End Sub

Sub Carousel_Spin()
	AddScore 100
	PlaySound "spinner", 0, 0.4
	If Not Ridden(4) Then Ride 4
End Sub
Sub Whirlwind_Spin()
	AddScore 100
	PlaySound "spinner", 0, 0.4
	If Not Ridden(5) Then Ride 5
End Sub

' Drop targets: bank 0 = Sweet Treats (left), bank 1 = Prize Pavilion (right)
Sub DropLollipop_Hit() : DropHit DropLollipop, 0 : End Sub
Sub DropPopcorn_Hit() : DropHit DropPopcorn, 0 : End Sub
Sub DropBalloon_Hit() : DropHit DropBalloon, 0 : End Sub
Sub DropTicket_Hit() : DropHit DropTicket, 1 : End Sub
Sub DropPlushie_Hit() : DropHit DropPlushie, 1 : End Sub
Sub DropIceCream_Hit() : DropHit DropIceCream, 1 : End Sub

Sub DropHit(t, bank)
	SetDrop t, True
	AddScore 1200
	PlaySound "ball_clack", 0, 0.5
	DropsLeft(bank) = DropsLeft(bank) - 1
	If DropsLeft(bank) <= 0 Then
		AddScore 15000
		ShowMessage "BANK COMPLETE", 20
		PlaySound "crowd_cheer", 0, 0.6
		If DropsLeft(1 - bank) <= 0 And Not ExtraLit Then
			ExtraLit = True : LExtraBall.State = 2
			ShowMessage "EXTRA BALL IS LIT - HIT THE PHOTO PAVILION", 30
		End If
		ResetDrops bank
	End If
End Sub

Sub ResetDrops(bank)
	DropsLeft(bank) = 3
	If bank = 0 Then
		SetDrop DropLollipop, False : SetDrop DropPopcorn, False : SetDrop DropBalloon, False
	Else
		SetDrop DropTicket, False : SetDrop DropPlushie, False : SetDrop DropIceCream, False
	End If
End Sub

' The Photo Pavilion collects a lit extra ball
Sub CollectExtra()
	If ExtraLit Then
		ExtraLit = False : LExtraBall.State = 0
		ExtraBalls = ExtraBalls + 1 : LShootAgain.State = 1
		PlaySound "vo_extra_ball", 0, 1
		ShowMessage "EXTRA BALL!", 25
	End If
End Sub

'---------------------------------------------------------------- E-V-O lanes, skill shot, lock
Sub LaneE_Hit() : Lane 0 : End Sub
Sub LaneV_Hit() : Lane 1 : End Sub
Sub LaneO_Hit() : Lane 2 : End Sub

Sub Lane(i)
	If SkillT > 0 Then
		SkillT = 0
		LV.State = Abs(LettersLit(1))
		If i = 1 Then
			AddScore 10000
			PlaySound "vo_skill_shot", 0, 1
			ShowMessage "SKILL SHOT!", 25
		End If
	End If
	AddScore 500
	PlaySound "shop_chime", 0, 0.4
	LettersLit(i) = True
	LettersToLights
	If LettersLit(0) And LettersLit(1) And LettersLit(2) Then
		LettersLit(0) = False : LettersLit(1) = False : LettersLit(2) = False
		LettersToLights
		AddScore 5000
		If BonusX < 5 Then BonusX = BonusX + 1
		If Not Multiball Then
			LockLit = True : LLock.State = 2
			PlaySound "vo_lock_lit", 0, 1
			ShowMessage "LOCK IS LIT - SHOOT THE FUNHOUSE", 25
		Else
			PlaySound "vo_evo_lit", 0, 1
		End If
	End If
End Sub

Sub LettersToLights()
	LE.State = Abs(LettersLit(0)) : LV.State = Abs(LettersLit(1)) : LO.State = Abs(LettersLit(2))
End Sub

' Lane change: the flippers move the lit letters left or right
Sub RotateLanes(dir)
	If Not GameOn Or SkillT > 0 Then Exit Sub
	Dim a, b, c
	a = LettersLit(0) : b = LettersLit(1) : c = LettersLit(2)
	If dir > 0 Then
		LettersLit(0) = c : LettersLit(1) = a : LettersLit(2) = b
	Else
		LettersLit(0) = b : LettersLit(1) = c : LettersLit(2) = a
	End If
	LettersToLights
End Sub

'---------------------------------------------------------------- saucers and scoops
Sub Manor_Hit()
	Hold 0
	Ride 6
	If Multiball Then SuperJackpot
End Sub
Sub Funhouse_Hit() : FunhouseHit : End Sub
Sub DropTower_Hit() : Hold 2 : Ride 9 : End Sub
Sub FerrisWheel_Hit() : Hold 3 : Ride 10 : End Sub
Sub LogFlume_Hit() : Hold 4 : Ride 11 : End Sub
Sub Monorail_Hit()
	' the Treetop Monorail carries the ball up the right side of the park
	Monorail.DestroyBall
	ExitQ(6) = ExitQ(6) + 1
	ExitT(6) = 14
	PlaySound "ball_lock", 0, 0.6
	Ride 13
End Sub
Sub Safari_Hit() : Hold 6 : Ride 16 : End Sub
Sub Aurora_Hit()
	Hold 7
	Ride 17
	If BonusX < 5 Then BonusX = BonusX + 1
End Sub

Sub Hold(i)
	HoldT(i) = 9
	PlaySound "ball_lock", 0, 0.6
End Sub

Sub FunhouseHit()
	Ride 7
	If LockLit And Not Multiball And GameOn Then
		' lock the ball inside the Funhouse and serve a new one
		LockLit = False : LLock.State = 0
		Funhouse.DestroyBall
		BIP = BIP - 1
		Locked = Locked + 1
		PlaySound "vo_locked", 0, 1
		If Locked >= 2 Then
			StartMultiball
		Else
			ShowMessage "BALL " & Locked & " LOCKED", 25
			PendingServe = True : ServeT = 10
		End If
	Else
		Hold 1
	End If
End Sub

Sub StartMultiball()
	Multiball = True
	Locked = 0
	LJackpot.State = 2
	PlaySound "vo_fright_night", 0, 1
	PlaySound "thunder", 0, 0.6
	ShowMessage "FRIGHT NIGHT MULTIBALL!", 40
	' both locked balls come back out of the Funhouse, plus a new ball at the plunger
	MBQueue = 2 : MBT = 8
	PendingServe = True : ServeT = 4
	BallSave = BallSaveTicks
End Sub

Sub EndMultiball()
	Multiball = False
	LJackpot.State = 0
	UpdateDisplay
End Sub

Sub Jackpot()
	AddScore 25000
	PlaySound "vo_jackpot", 0, 1
	ShowMessage "JACKPOT!", 20
End Sub

Sub SuperJackpot()
	AddScore 100000
	PlaySound "vo_super_jackpot", 0, 1
	PlaySound "firework", 0, 0.7
	ShowMessage "SUPER JACKPOT!", 30
End Sub

'---------------------------------------------------------------- coasters and tunnels
Sub CoasterWingIn_Hit() : Coaster CoasterWingIn, 0, 0 : End Sub
Sub CoasterWaterIn_Hit() : Coaster CoasterWaterIn, 1, 1 : End Sub
Sub CoasterSuspIn_Hit() : Coaster CoasterSuspIn, 2, 2 : End Sub
Sub CoasterHyperIn_Hit() : Coaster CoasterHyperIn, 3, 3 : End Sub

Sub Coaster(trig, rideIdx, exitIdx)
	' only a ball shot up into the entrance boards the coaster
	If ActiveBall.VelY > -RideSpeed Then Exit Sub
	trig.DestroyBall
	ExitQ(exitIdx) = ExitQ(exitIdx) + 1
	ExitT(exitIdx) = 16
	PlaySound "coaster_lift", 0, 0.6
	PlaySound "coaster_track_rush", 0, 0.5
	Ride rideIdx
	If Multiball Then Jackpot
End Sub

Sub TunnelEastIn_Hit() : Tunnel TunnelEastIn, 4 : End Sub
Sub TunnelWestIn_Hit() : Tunnel TunnelWestIn, 5 : End Sub

Sub Tunnel(trig, exitIdx)
	trig.DestroyBall
	ExitQ(exitIdx) = ExitQ(exitIdx) + 1
	ExitT(exitIdx) = 14
	AddScore 5500
	PlaySound "train_whistle", 0, 0.7
	PlaySound "vo_train_tunnel", 0, 1
End Sub

'---------------------------------------------------------------- the 100 ms tick
' the web table's own drop targets sink with their VPX targets
Sub SetDrop(t, down)
	t.IsDropped = down
	If down Then DropVis t.Name, -80 Else DropVis t.Name, 0
End Sub

' the web flippers follow the VPX flippers; the carousel turns
Dim CarA
Sub FastTick_Timer()
	FlipL_Set 0, LeftFlipper.CurrentAngle - LeftFlipper.StartAngle
	FlipR_Set 0, RightFlipper.CurrentAngle - RightFlipper.StartAngle
	FlipL1_Set 0, LeftFlipper1.CurrentAngle - LeftFlipper1.StartAngle
	FlipR1_Set 0, RightFlipper1.CurrentAngle - RightFlipper1.StartAngle
	CarA = CarA + 0.6
	If CarA >= 360 Then CarA = CarA - 360
	CarouselSpin_Set 0, CarA
End Sub

Sub Tick_Timer()
	Dim i
	For i = 0 To 7
		If HoldT(i) > 0 Then
			HoldT(i) = HoldT(i) - 1
			If HoldT(i) = 0 Then
				Holders(i).Kick HoldAngle(i), HoldSpeed(i)
				PlaySound "plunger", 0, 0.5
			End If
		End If
	Next
	For i = 0 To 6
		If ExitQ(i) > 0 Then
			ExitT(i) = ExitT(i) - 1
			If ExitT(i) <= 0 Then
				Exits(i).CreateBall
				Exits(i).Kick ExitAngle(i), ExitSpeed(i)
				ExitQ(i) = ExitQ(i) - 1
				ExitT(i) = 6
				PlaySound "ramp_whoosh", 0, 0.6
			End If
		End If
	Next
	If MBQueue > 0 Then
		MBT = MBT - 1
		If MBT <= 0 Then
			Funhouse.CreateBall
			Funhouse.Kick 193, 6
			BIP = BIP + 1
			MBQueue = MBQueue - 1
			MBT = 8
		End If
	End If
	If PendingServe Then
		ServeT = ServeT - 1
		If ServeT <= 0 Then
			PendingServe = False
			ServeBall
		End If
	End If
	If BallSave > 0 Then BallSave = BallSave - 1
	If SkillT > 0 Then
		SkillT = SkillT - 1
		If SkillT = 0 Then LV.State = Abs(LettersLit(1))
	End If
	If MessageT > 0 Then
		MessageT = MessageT - 1
		If MessageT = 0 Then UpdateDisplay
	End If
	If Not GameOn Then Attract
End Sub

' gentle attract show: rides light up one after another (no strobing)
Sub Attract()
	AttractT = AttractT + 1
	If AttractT Mod 4 = 0 Then
		Dim k : k = (AttractT \ 4) Mod 18
		RideLight(k).State = 1
		RideLight((k + 12) Mod 18).State = 0
	End If
End Sub
