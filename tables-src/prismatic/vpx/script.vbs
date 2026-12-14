Option Explicit
'*****************************************************************************************
' PRISMATIC  -  retro sci-fi crystal pinball for Visual Pinball X 10.9
' Art & Design by Evo (Realitycraft).  Creative Commons: CC BY.
' Rules ported from the Pillowfort table (src/physics.ts, config.ts, secrets.ts, videoMode.ts):
'  - Six modes, each with its own artwork and style: Prism Rush (ramps 2.5x), Vault Heist (6-ramp lock, vault 2x),
'    Crystal Cavern (caves, drops and guardian 2.5x), Neon Overdrive (bumpers 3x, spinners 3x), Cyber Grid (portals
'    2.5x, portal warps reset the drops) and Prismatic Source (4-ball multiball, 3x). Three objectives master a mode.
'  - 8 ramps (6 in Vault Heist) open the Underground Vault; vault shots lock balls; the third lock starts Trinity
'    Multiball. The guardian's jaws open after 2 hits: jackpots in multiball, the vault in single ball.
'  - E-V-O lanes raise the multiplier. B-A-L-L-S and S-T-E-E-L open the Obsidian Grotto; every 4th trap door shot in
'    single ball starts video mode. Portals charge from almost every switch; warp Alpha <-> Omega.
'  - Missions, secret clues, the 10-piece board collection, extra ball lanes, the Lorentz flux trap, side lane save
'    posts, sling tiers, twin spinners, ramp combos, meteor storms, physics modifiers, secrets and easter eggs.
'  - Retro Wizard Mode: master 6 modes, 18 ramps, 3 portal warps, 2 multiballs and 2 missions.
'  - Tycoon: 1 credit per 12,000 points; spend credits between balls on 8 upgrades.
'  - Remix (attract): left flipper cycles the playfield artwork, right flipper the backglass, left magna the style.
'  - 2P Versus: right magna in attract picks 1P / 2P (or press Start again on ball 1).
'*****************************************************************************************
Const K = 0.0208333          ' web px/s -> VPX velocity (25/12 VPU per px, per 10 ms)
Const MaxBallsPerGame = 3

' ---- art, styles, modes (src/config.ts)
Dim ArtName, StyleName, ModeName, ModeShort, ModeTag, ModeArt, ModeStyle, ModeColor, ModeVO
ArtName = Array("PRISM PORTAL", "SPECTRUM SPHERE", "SUMMIT SPECTRUM", "PRISM CITADEL", "TWILIGHT BAY", "CHROMATIC PULSE", "HORIZON VISION", "NEBULA VORTEX")
StyleName = Array("ORIGINAL", "PRISM CHROME", "NEON VISOR", "CYBER HOLO", "SOLAR SYNTH", "ULTRAVIOLET")
ModeName = Array("PRISM RUSH", "VAULT HEIST", "CRYSTAL CAVERN", "NEON OVERDRIVE", "CYBER GRID", "PRISMATIC SOURCE")
ModeShort = Array("RUSH", "VAULT", "CAVERN", "NEON", "GRID", "SOURCE")
ModeTag = Array("RAMPS 2.5X", "6-RAMP LOCK", "CAVE + DROPS", "BUMP + SPIN 3X", "PORTAL + DROPS", "4-BALL 3X")
ModeArt = Array(0, 3, 1, 5, 6, 2)
ModeStyle = Array(1, 3, 5, 4, 2, 1)
ModeColor = Array("c", "g", "v", "y", "c", "m")
ModeVO = Array("vo_mode_prism_rush", "vo_mode_vault_heist", "vo_mode_crystal_cavern", "vo_mode_neon_overdrive", "vo_mode_cyber_grid", "vo_mode_prismatic_source")
' ---- missions (physics.ts MISSION_CATALOG): kind 0 sculpture/center ramp, 1 switch, 2 ramp, 3 sculpture, 4 portal
Dim MisTitle, MisGoal, MisTime, MisReward, MisVO
MisTitle = Array("CRYSTAL CANYON HURRY-UP", "SPECTRUM FRENZY", "QUAD RAMP RUSH", "GUARDIAN AWAKENING", "PORTAL EXPEDITION")
MisGoal = Array(1, 12, 4, 4, 1)
MisTime = Array(160, 180, 200, 220, 200)
MisReward = Array(24000, 22000, 28000, 30000, 26000)
MisVO = Array("vo_mission_crystal_hurryup", "vo_mission_spectrum_frenzy", "vo_mission_ramp_rush", "vo_mission_guardian", "vo_mission_portal")
' ---- tycoon upgrades (config.ts TYCOON_UPGRADES)
Dim UpgName, UpgMax, UpgBase, UpgStep, UpgDesc
UpgName = Array("RAMP OVERDRIVE", "BUMPER SURGE", "MODULAR ART", "PRISM LIGHTING", "BALL SAVER", "PORTAL BOOST", "MAGNET SAVE", "WIZARD SHORTCUT")
UpgMax = Array(3, 3, 3, 3, 3, 3, 3, 2)
UpgBase = Array(40, 45, 60, 50, 30, 65, 90, 300)
UpgStep = Array(90, 95, 120, 100, 70, 135, 190, 500)
UpgDesc = Array("+35% ramp score & -1 ramp per Vault lock", "Higher pop-bumper power & points", "Unlocks Backglass Decals, Front Art & +15% pts", _
	"Boosts cabinet LEDs, bloom & +10% all hits", "+0.3s launch save (up to 5.9s)", "Faster charge & +50% warp bonus", _
	"Saves draining balls (1/ball per lvl)", "Lv1: 50% faster Wizard - Lv2: Instant Wizard!")
' ---- secrets (secrets.ts DEFAULT_EASTER_EGGS)
Dim EggName
EggName = Array("PRECISION CALIBRATOR", "SECRET VAULT SURGE", "PRISM OVERCLOCK", "CHROME RESONANCE", "PRISM ECHO CHAMBER", "CHROMATIC OVERDRIVE", "MASTER RAMP VAULT")
Dim ClueLine
ClueLine = Array("THE CRYSTAL TREE REMEMBERS THE FIRST BEAM", "EIGHT RAMPS SHATTER THE OBSIDIAN VAULT SEAL", _
	"BENEATH THE MIRROR LIES THE HIDDEN GROTTO", "ALL SPECTRUMS CONVERGE AT THE PRISMATIC SOURCE")

' ---- game state
Dim GameOn, NumPlayers, AP, SelPlayers, BIP, Tilted, TiltWarn, TiltT, Upg(7), Eggs, CreditCarry, HighScore
Dim Mode, ArtPf, ArtBg, Style, MbMode, MbBonus, MbMult, SourceT, WizT, WizJackpots, SaverT, SaverUsed, SkillT, SkillLane
Dim ShotMult, ShotMultT, ComboChain, ComboT, RampComboT, LastRamp, RampsInCombo, LastSpin, TwinT, PhysMod, PhysModT
Dim MisIdx, MisProg, MisT, MouthOpen, MouthT, MouthHits, MouthShots, VaultT, GrottoT, PortalCool, FluxCool, FluxHold
Dim PostUp(1), PopHits(3), PopRespawnT, PopMomentum, StormT, StormCombo, StormCool, PendingQ, PendingT
Dim VideoOn, VideoT, VideoCur, VideoScore, VideoNodeX(15), VideoNodeY(15), VideoNodeKind(15), VideoNodeDone(15)
Dim ShopOn, ShopSel, ShopT, BallEndT, GameOverT, PlungerHeld, Precision, FlipCode, AttractT, T100, MsgT
Dim HoldKick(4), HoldT(4), RideQ(2), RideT(2), RideBall(2), RideRamp(2), RideU(2), LastFrame, CrownA, PortAng, FluxA, SpinLA, SpinRA
Dim JawAnim, LidV, LidG, PostAnim(1), PopAnim(3), Msg1, Msg2, MsgCol
' ---- per player (the current player's copy lives in these; SavePlayer/LoadPlayer swap them)
Dim Score, BallNum, MaxBalls, Mult, Credits, EvoLit, BallsLit, SteelLit, Locks, VaultRamps, VaultOpen, PortalCharge, SourceCharge
Dim ModesDone, ModeObj, Missions, NextMission, Clues, Caves, Board, BoardBonus, EbBits, EbStreak, EbLit, EbT, ExtraEarned
Dim RampHits, PortalsUsed, MbCount, RampCombos, SkillStreak, PrecisionShots, Traps, WizCount, SlingHits, SlingTier, SlingBank
Dim Magnet, WizNotified, PrismVictory, SideSaves
Dim PS(1, 40)
ModeObj = Array(0, 0, 0, 0, 0, 0)

'---------------------------------------------------------------- setup
Sub Table1_Init()
	LedInit
	RampInit
	RideRamp(0) = -1 : RideRamp(1) = -1 : RideRamp(2) = -1
	GameOn = False : NumPlayers = 1 : SelPlayers = 1 : AP = 0 : HighScore = 50000
	ArtPf = 1 : ArtBg = 0 : Style = 0 : Mode = 0
	ArtSet ArtPf, ArtBg, Style
	OverlaySet 0
	ResetTable
	LastFrame = GameTime
	PlaySound "prism_rock_bgm", -1, 0.1
	ScoreText.Text = "PRISMATIC"
	InfoText.Text = "ART & DESIGN BY EVO - PRESS START"
	ShowMsg "PRISMATIC", "PRESS START", "c", 0
End Sub

Sub Table1_Exit()
	StopSound "prism_rock_bgm"
End Sub

Sub ResetTable()
	Dim i
	For i = 0 To 4 : SetDrop i, False : Next
	For i = 0 To 3 : PopHits(i) = 0 : SetPop i, True : Next
	For i = 0 To 1 : PostUp(i) = True : Next
	PostL_Set 0, 0 : PostR_Set 0, 0
	MouthOpen = False : MouthT = 0 : MouthHits = 0 : Mouth.Enabled = False : JawShow False
	VaultT = 0 : GrottoT = 0 : Vault.Enabled = False : Grotto.Enabled = False
	PortalA.Enabled = False : PortalO.Enabled = False
	For i = 0 To 2 : EvoBoxSet i, False : Next
	For Each i In Array(LE, LV, LO, LLock1, LLock2, LLock3, LVault, LGrotto, LMouth, LPortalA, LPortalO, LFlux, LPostL, LPostR, LRampL, LRampC, LRampR, _
		LSpinL, LSpinR, LVaultArrow, LGrottoArrow, LMult, LSpec, LShootAgain, LWizard, LM0, LM1, LM2, LM3, LM4, LM5, _
		LB0, LB1, LB2, LB3, LB4, LS0, LS1, LS2, LS3, LS4)
		i.State = 0
	Next
End Sub

'---------------------------------------------------------------- keys
Sub Table1_KeyDown(ByVal keycode)
	If keycode = StartGameKey Then
		If Not GameOn Then
			StartGame SelPlayers
		ElseIf NumPlayers = 1 And BallNum = 1 And AP = 0 And Score = 0 Then
			NumPlayers = 2 : PlaySound "sfx_chime", 0, 0.8
			ShowMsg "2P VERSUS", "PLAYER 2 JOINS", "m", 20
		End If
	End If
	If keycode = LeftFlipperKey Then FlipperKey 0, True
	If keycode = RightFlipperKey Then FlipperKey 1, True
	If keycode = PlungerKey Then
		If ShopOn Then
			CloseShop
		ElseIf GameOn Then
			Plunger.PullBack : PlungerHeld = True : WebPull = 0 : PullDir = 1
		End If
	End If
	If keycode = LeftMagnaSave Then
		If Not GameOn Then
			Style = (Style + 1) Mod 6 : RemixShow
		ElseIf Not ShopOn And Not VideoOn And Not Tilted Then
			SetMode (Mode + 1) Mod 6, True
		End If
	End If
	If keycode = RightMagnaSave Then
		If Not GameOn Then
			SelPlayers = 3 - SelPlayers : PlaySound "sfx_lane", 0, 0.8
			ShowMsg "PLAYERS: " & SelPlayers, "PRESS START", "y", 0
		ElseIf Not ShopOn And Not VideoOn And Not Tilted Then
			If WizardReady() Then
				StartWizard False
			ElseIf SourceCharge >= 100 Then
				StartSource False
			Else
				ShowMsg "SOURCE " & Int(SourceCharge) & "%", WizardLine(), "v", 20
			End If
		End If
	End If
	If keycode = LeftTiltKey Then Nudge 90, 2 : TiltHit
	If keycode = RightTiltKey Then Nudge 270, 2 : TiltHit
	If keycode = CenterTiltKey Then Nudge 0, 2 : TiltHit
End Sub

Sub Table1_KeyUp(ByVal keycode)
	If keycode = LeftFlipperKey Then FlipperKey 0, False
	If keycode = RightFlipperKey Then FlipperKey 1, False
	If keycode = PlungerKey And PlungerHeld Then
		PlungerHeld = False
		Plunger.Fire
		PlaySound "sfx_plunger", 0, 0.8
		Launch
	End If
End Sub

Sub FlipperKey(side, down)
	If side = 0 Then KeyL = down Else KeyR = down
	If Not GameOn Then
		If down Then
			If side = 0 Then ArtPf = (ArtPf + 1) Mod 8 Else ArtBg = (ArtBg + 1) Mod 8
			RemixShow
		End If
		Exit Sub
	End If
	If ShopOn Then
		If down Then
			If side = 0 Then ShopSel = (ShopSel + 1) Mod 8 : PlaySound "sfx_lane", 0, 0.6 Else BuyUpgrade
			ShopT = 150 : ShopDraw
		End If
		Exit Sub
	End If
	If VideoOn Then Exit Sub
	If Tilted Then
		LeftFlipper.RotateToStart : RightFlipper.RotateToStart
		Exit Sub
	End If
	If down Then
		If side = 0 Then LeftFlipper.RotateToEnd Else RightFlipper.RotateToEnd
		PlaySound "sfx_flipper_up", 0, 0.5
		' the flippers move the lit E-V-O lanes; with the ball staged they also aim the skill shot
		RotateEvo 2 * side - 1
		If BallStaged() Then
			If SkillT > 0 Then SkillLane = (SkillLane + 2 * side - 1 + 3) Mod 3
			FlipCode = Right(FlipCode & Mid("LR", side + 1, 1), 8)
			If Right(FlipCode, 6) = "LRLRLR" Or Right(FlipCode, 6) = "RLRLRL" Then Egg 3
			EvoLights
		End If
	Else
		If side = 0 Then LeftFlipper.RotateToStart Else RightFlipper.RotateToStart
		PlaySound "sfx_flipper_down", 0, 0.3
	End If
End Sub

' the web plunger (physics.ts releasePlunger): the pull swings 0.16..1 while held; a release in the gold sweet spot
' (62-78%) is a precision launch aimed at the lit lane, otherwise the launch speed follows the pull
Dim WebPull, PullDir
Sub Launch()
	Dim b, vy, isPrec
	isPrec = (WebPull >= 0.62 And WebPull <= 0.78)
	Precision = isPrec
	For Each b In GetBalls
		If b.X > X(489) And b.Y > Y(760) Then
			If isPrec Then
				vy = LaneLaunch(SkillLane) - (WebPull - 0.7) * 10
				b.VelX = -12 * K
			Else
				vy = 1360 + Max(0.42, WebPull) * 300
				b.VelX = (-12 + (Rnd - 0.5) * 10) * K
			End If
			b.VelY = -vy * K
		End If
	Next
	WebPull = 0
End Sub

' launch speeds (px/s) that drop the ball into E, V and O on this VPX table (the web table: 1595, 1540, 1566)
Function LaneLaunch(lane)
	LaneLaunch = Array(1600, 1540, 1495)(lane)
End Function

Function BallStaged()
	Dim b
	BallStaged = False
	For Each b In GetBalls
		If b.X > X(484) And b.Y > Y(760) Then BallStaged = True
	Next
End Function

Function X(px) : X = px * 25 / 12 : End Function
Function Y(py) : Y = py * 25 / 12 : End Function

Sub TiltHit()
	PlaySound "sfx_kickout", 0, 0.4
	If Not GameOn Or Tilted Then Exit Sub
	TiltWarn = TiltWarn + 1 : TiltT = 30
	If TiltWarn >= 3 Then
		Tilted = True
		LeftFlipper.RotateToStart : RightFlipper.RotateToStart
		PlaySound "vo_tilt", 0, 1
		ShowMsg "TILT", "", "m", 40
	Else
		ShowMsg "DANGER " & TiltWarn & "/3", "NUDGE WARNING", "y", 15
	End If
End Sub

'---------------------------------------------------------------- remix (attract)
Sub RemixShow()
	ArtSet ArtPf, ArtBg, Style
	PlaySound "sfx_chime", 0, 0.5
	ShowMsg ArtName(ArtPf), StyleName(Style), "c", 0
	RemixShow2
End Sub

'---------------------------------------------------------------- game flow
Sub StartGame(np)
	Dim i, j
	GameOn = True : NumPlayers = np : AP = 0 : Tilted = False : TiltWarn = 0
	For i = 0 To 7 : Upg(i) = 0 : Next
	Eggs = 0 : CreditCarry = 0
	For i = 1 To 0 Step -1
		NewPlayer
		SavePlayer i
	Next
	LoadPlayer 0
	Mode = 0 : MbMode = 0 : MbBonus = 0 : MbMult = 1 : SourceT = 0 : WizT = 0 : WizJackpots = 0
	ShotMult = 1 : ShotMultT = 0 : ComboChain = 0 : ComboT = 0 : RampComboT = 0 : LastRamp = -1 : RampsInCombo = 0
	LastSpin = -1 : TwinT = 0 : PhysMod = 0 : PhysModT = 0 : MisIdx = -1 : StormT = 0 : StormCool = 48 : PendingQ = 0
	VideoOn = False : ShopOn = False : BallEndT = 0 : GameOverT = 0 : PopMomentum = 0 : PopRespawnT = 0
	For i = 0 To 2 : RideQ(i) = 0 : Next
	ResetTable
	OverlaySet 0
	StopSound "game_over_theme"
	PlaySound "vo_welcome", 0, 1
	ShowMsg IIf(np = 2, "PRISMATIC 2P READY", "PRISMATIC READY!"), "AIM FOR LIT TOP LANE", "c", 40
	ServeBall
End Sub

Function IIf(c, a, b)
	If c Then IIf = a Else IIf = b
End Function

Sub NewPlayer()
	Score = 0 : BallNum = 1 : MaxBalls = MaxBallsPerGame : Mult = 1 : Credits = 0 : EvoLit = 0 : BallsLit = 0 : SteelLit = 0
	Locks = 0 : VaultRamps = 0 : VaultOpen = False : PortalCharge = 0 : SourceCharge = 0 : ModesDone = 0
	ModeObj = Array(0, 0, 0, 0, 0, 0)
	Missions = 0 : NextMission = 0 : Clues = 0 : Caves = 0 : Board = 0 : BoardBonus = False : EbBits = 0 : EbStreak = 0
	EbLit = False : EbT = 0 : ExtraEarned = 0 : RampHits = 0 : PortalsUsed = 0 : MbCount = 0 : RampCombos = 0
	SkillStreak = 0 : PrecisionShots = 0 : Traps = 0 : WizCount = 0 : SlingHits = 0 : SlingTier = 0 : SlingBank = 0
	Magnet = 0 : WizNotified = False : PrismVictory = False : SideSaves = 0
End Sub

Sub SavePlayer(p)
	PS(p, 0) = Score : PS(p, 1) = BallNum : PS(p, 2) = MaxBalls : PS(p, 3) = Mult : PS(p, 4) = Credits : PS(p, 5) = EvoLit
	PS(p, 6) = BallsLit : PS(p, 7) = SteelLit : PS(p, 8) = Locks : PS(p, 9) = VaultRamps : PS(p, 10) = VaultOpen
	PS(p, 11) = PortalCharge : PS(p, 12) = SourceCharge : PS(p, 13) = ModesDone : PS(p, 14) = ModeObj : PS(p, 15) = Missions
	PS(p, 16) = NextMission : PS(p, 17) = Clues : PS(p, 18) = Caves : PS(p, 19) = Board : PS(p, 20) = BoardBonus
	PS(p, 21) = EbBits : PS(p, 22) = EbStreak : PS(p, 23) = EbLit : PS(p, 24) = EbT : PS(p, 25) = ExtraEarned
	PS(p, 26) = RampHits : PS(p, 27) = PortalsUsed : PS(p, 28) = MbCount : PS(p, 29) = RampCombos : PS(p, 30) = SkillStreak
	PS(p, 31) = PrecisionShots : PS(p, 32) = Traps : PS(p, 33) = WizCount : PS(p, 34) = SlingHits : PS(p, 35) = SlingTier
	PS(p, 36) = SlingBank : PS(p, 37) = Magnet : PS(p, 38) = WizNotified : PS(p, 39) = PrismVictory : PS(p, 40) = SideSaves
End Sub

Sub LoadPlayer(p)
	Score = PS(p, 0) : BallNum = PS(p, 1) : MaxBalls = PS(p, 2) : Mult = PS(p, 3) : Credits = PS(p, 4) : EvoLit = PS(p, 5)
	BallsLit = PS(p, 6) : SteelLit = PS(p, 7) : Locks = PS(p, 8) : VaultRamps = PS(p, 9) : VaultOpen = PS(p, 10)
	PortalCharge = PS(p, 11) : SourceCharge = PS(p, 12) : ModesDone = PS(p, 13) : ModeObj = PS(p, 14) : Missions = PS(p, 15)
	NextMission = PS(p, 16) : Clues = PS(p, 17) : Caves = PS(p, 18) : Board = PS(p, 19) : BoardBonus = PS(p, 20)
	EbBits = PS(p, 21) : EbStreak = PS(p, 22) : EbLit = PS(p, 23) : EbT = PS(p, 24) : ExtraEarned = PS(p, 25)
	RampHits = PS(p, 26) : PortalsUsed = PS(p, 27) : MbCount = PS(p, 28) : RampCombos = PS(p, 29) : SkillStreak = PS(p, 30)
	PrecisionShots = PS(p, 31) : Traps = PS(p, 32) : WizCount = PS(p, 33) : SlingHits = PS(p, 34) : SlingTier = PS(p, 35)
	SlingBank = PS(p, 36) : Magnet = PS(p, 37) : WizNotified = PS(p, 38) : PrismVictory = PS(p, 39) : SideSaves = PS(p, 40)
End Sub

Sub ServeBall()
	Dim i
	BallRelease.CreateBall
	BallRelease.Kick 180, 1
	BIP = BIP + 1
	SkillT = 36 : SkillLane = 1 : SaverUsed = False : SaverT = 0 : FlipCode = "" : Precision = False
	Magnet = Upg(6)
	Tilted = False : TiltWarn = 0
	For i = 0 To 1 : PostUp(i) = True : Next
	TableFromPlayer
	PlaySound "vo_auto_launch", 0, 0.6
End Sub

' lights and targets that belong to the current player
Sub TableFromPlayer()
	Dim i
	For i = 0 To 4
		SetDrop i, (BallsLit And 2 ^ i) <> 0
	Next
	EvoLights
	UpdateLights
End Sub

Sub LaneExit_Hit()
	If Not GameOn Then Exit Sub
	If Not SaverUsed And MbMode = 0 Then
		SaverT = 50 + Upg(4) * 3 : If SaverT > 60 Then SaverT = 60
		SaverUsed = True
	End If
End Sub

Sub Drain_Hit()
	Dim live
	Drain.DestroyBall
	BIP = BIP - 1
	PlaySound "sfx_drain", 0, 0.8
	If Not GameOn Or BallEndT > 0 Then Exit Sub
	live = LiveBalls()
	If MbMode <> 0 Then
		If live <= 1 Then EndMultiball
		If live >= 1 Then Exit Sub
	End If
	If live > 0 Then Exit Sub
	If SaverT > 0 And Not Tilted Then
		SaverT = 0
		AutoLaunch
		PlaySound "vo_ball_saved", 0, 1
		ShowMsg "BALL SAVED!", "AUTO-LAUNCH", "c", 20
		Exit Sub
	End If
	EndOfBall
End Sub

Function RidersOut()
	RidersOut = RideQ(0) + RideQ(1) + RideQ(2)
End Function

' balls on the table, riding a ramp, or waiting to be launched
Function LiveBalls()
	LiveBalls = BIP + PendingQ + RidersOut()
End Function

Sub AutoLaunch()
	BallRelease.CreateBall
	BallRelease.Kick 0, 27
	BIP = BIP + 1
End Sub

Sub EndMultiball()
	MbMode = 0 : MbBonus = 0 : MbMult = 1
	If SourceT = 0 And WizT = 0 Then
		PhysMod = 0 : PhysModT = 0
		VaultOpen = False : VaultRamps = 0 : VaultT = 0 : Vault.Enabled = False
	End If
	ShowMsg "MULTIBALL OVER", "HIT RAMPS - VAULT", "y", 20
	UpdateLights
End Sub

Sub EndOfBall()
	Dim bonus
	bonus = 0
	If Not Tilted And SlingBank > 0 Then
		bonus = SlingBank * Mult
		Score = Score + bonus
	End If
	SlingHits = 0 : SlingTier = 0 : SlingBank = 0
	MbMode = 0 : MbBonus = 0 : MbMult = 1 : SourceT = 0 : WizT = 0 : PhysMod = 0 : PhysModT = 0 : MisIdx = -1
	ComboChain = 0 : ComboT = 0 : StormT = 0
	Tilted = False : TiltWarn = 0
	LeftFlipper.RotateToStart : RightFlipper.RotateToStart
	If bonus > 0 Then ShowMsg "BALL " & BallNum & " COMPLETE", "SLING BONUS " & FormatNumber(bonus, 0), "c", 20 Else ShowMsg "BALL " & BallNum & " COMPLETE", "", "c", 20
	BallEndT = 21
End Sub

' after the ball-end pause: the tycoon shop when credits allow, then the next ball
Sub AfterBallEnd()
	If Credits >= CheapestUpgrade() Then
		OpenShop
	Else
		NextBall
	End If
End Sub

Sub NextBall()
	SavePlayer AP
	If NumPlayers = 2 Then
		If AP = 0 Then
			AP = 1
		Else
			PS(0, 1) = PS(0, 1) + 1 : PS(1, 1) = PS(1, 1) + 1
			AP = 0
		End If
		LoadPlayer AP
	Else
		BallNum = BallNum + 1
	End If
	If BallNum > MaxBalls Then
		GameOver
		Exit Sub
	End If
	ShowMsg "P" & (AP + 1) & " - BALL " & BallNum & "/" & MaxBalls, "AIM LIT LANE", "y", 25
	ServeBall
End Sub

Sub GameOver()
	Dim p, best
	GameOn = False
	SavePlayer AP
	best = PS(0, 0)
	If NumPlayers = 2 And PS(1, 0) > best Then best = PS(1, 0)
	If best > HighScore Then HighScore = best
	PlaySound "vo_game_over", 0, 1
	PlaySound "game_over_theme", 0, 0.4
	If NumPlayers = 2 Then
		If PS(0, 0) >= PS(1, 0) Then p = 1 Else p = 2
		ShowMsg "GAME OVER - P" & p & " WINS", FormatNumber(best, 0), "m", 0
	Else
		ShowMsg "GAME OVER", FormatNumber(best, 0), "m", 0
	End If
	ResetTable
	AttractT = 0
End Sub

'---------------------------------------------------------------- scoring (physics.ts awardPoints)
Sub Award(pts, label, combo)
	Dim total, comboBonus, stack, artMult, frenzy, upgMult, earned
	If Not GameOn Or Tilted Then Exit Sub
	If combo Then
		ComboChain = ComboChain + 1
		ComboT = 32 : If Mode = 0 Then ComboT = 46
		If WizT > 0 Then ComboT = 55
	End If
	artMult = 1 : If ArtPf = 6 Then artMult = 1.15
	comboBonus = 1 + Min(ComboChain, 12) * 0.12
	stack = 1
	If LiveBalls() >= 2 Then stack = Min(8, LiveBalls() + Int(MbBonus))
	MbMult = stack
	If SourceT > 0 And stack < 3 Then stack = 3
	If WizT > 0 And stack < 5 Then stack = 5
	frenzy = 1 : If MisIdx = 1 Then frenzy = 1.5
	upgMult = 1 + Upg(2) * 0.15 + Upg(3) * 0.1
	total = Int(pts * Mult * comboBonus * artMult * stack * frenzy * PhysScore() * upgMult + 0.5)
	Score = Score + total
	CreditCarry = CreditCarry + total
	If CreditCarry >= 12000 Then
		earned = Int(CreditCarry / 12000)
		CreditCarry = CreditCarry - earned * 12000
		Credits = Credits + earned
	End If
	If Score > HighScore Then HighScore = Score
	If label <> "" And MsgT <= 0 Then ShowMsg label, FormatNumber(total, 0), "w", 8
End Sub

Function Min(a, b)
	If a < b Then Min = a Else Min = b
End Function

Function PhysScore()
	PhysScore = Array(1.0, 1.15, 1.2, 1.35, 1.25)(PhysMod)
End Function

Function PhysLabel()
	PhysLabel = Array("STANDARD", "TURBO FLIPPERS", "PRISM LOW-G", "HYPER GRAVITY", "SUPER ELASTIC")(PhysMod)
End Function

Sub SetPhys(m, ticks)
	PhysMod = m
	If m = 0 Then PhysModT = 0
	If m <> 0 And PhysModT < ticks Then PhysModT = ticks
End Sub

Sub BoardCollect(bit)
	If (Board And 2 ^ bit) <> 0 Then Exit Sub
	Board = Board Or 2 ^ bit
	Dim n, i : n = 0
	For i = 0 To 9
		If (Board And 2 ^ i) <> 0 Then n = n + 1
	Next
	If n = 10 And Not BoardBonus Then
		BoardBonus = True : SourceCharge = 100
		Award 50000, "SPECTRUM BONUS", True
		PlaySound "vo_mode_prismatic_source", 0, 1
		ShowMsg "ALL 10 COLLECTED!", "SOURCE READY", "y", 30
	ElseIf n = 5 Then
		Award 12000, "HALF BOARD!", True
		UncoverClue
	End If
End Sub

Sub UncoverClue()
	If Clues >= 4 Then Exit Sub
	Clues = Clues + 1
	AddSource 18
	Award 7500, "", False
	If Clues = 4 Then
		Award 35000, "", True
		OpenVault False
		PlaySound "vo_vault_open", 0, 1
		ShowMsg "ALL 4 CLUES SOLVED!", "VAULT OPEN +35,000", "y", 30
	Else
		If Clues = 1 Then PlaySound "vo_secret_clue", 0, 1
		ShowMsg "SECRET CLUE " & Clues & "/4", ClueLine(Clues - 1), "v", 30
	End If
End Sub

Sub AddPortal(n)
	Dim was, m
	If Not GameOn Then Exit Sub
	was = PortalCharge >= 100
	m = (1 + Upg(5) * 0.25) : If Mode = 4 Then m = m * 1.65
	PortalCharge = Min(100, PortalCharge + n * m)
	If Not was And PortalCharge >= 100 Then
		PlaySound "sfx_portal", 0, 0.6
		ShowMsg "PORTALS CHARGED!", "ALPHA - OMEGA READY", "c", 20
	End If
	PortalLights
End Sub

Sub AddSource(n)
	Dim was
	If Not GameOn Or SourceT > 0 Or WizT > 0 Or LiveBalls() >= 2 Or MbMode <> 0 Then Exit Sub
	was = SourceCharge >= 100
	SourceCharge = Min(100, SourceCharge + IIf(n * 0.42 > 0.5, n * 0.42, 0.5))
	If Not was And SourceCharge >= 100 Then
		PlaySound "vo_mode_prismatic_source", 0, 1
		ShowMsg "PRISMATIC SOURCE READY!", "CENTER RAMP OR R MAGNA", "m", 30
	End If
End Sub

'---------------------------------------------------------------- modes
Sub SetMode(m, announce)
	Mode = m
	ArtPf = ModeArt(m) : ArtBg = ModeArt(m) : Style = ModeStyle(m)
	ArtSet ArtPf, ArtBg, Style
	OverlaySet m
	Select Case m
		Case 1 : If VaultRamps >= VaultRampsNeeded() And Not VaultOpen Then OpenVault False
		Case 2 : OpenGrotto 650
		Case 4 : If PortalCharge < 85 Then PortalCharge = 85
		Case 5 : If GameOn And SourceT = 0 Then StartSource True
	End Select
	If announce And m <> 5 Then
		PlaySound ModeVO(m), 0, 1
		ShowMsg ModeName(m), ModeTag(m), ModeColor(m), 30
	End If
	PortalLights
	UpdateLights
End Sub

Function VaultRampsNeeded()
	Dim b
	If Mode = 1 Then b = 6 Else b = 8
	VaultRampsNeeded = b + Min(2, Locks) - Upg(0)
	If VaultRampsNeeded < 3 Then VaultRampsNeeded = 3
End Function

Sub ModeObjective(label)
	Dim n
	If Not GameOn Or WizT > 0 Then Exit Sub
	If (ModesDone And 2 ^ Mode) <> 0 Then
		CheckWizard
		Exit Sub
	End If
	n = ModeObj(Mode) + 1 : ModeObj(Mode) = n
	If n < 3 Then
		ShowMsg ModeShort(Mode) & " " & n & "/3", label, ModeColor(Mode), 15
		Exit Sub
	End If
	ModesDone = ModesDone Or 2 ^ Mode
	ShowMsg "MODE MASTERED (" & ModesMastered() & "/6)", ModeName(Mode), "g", 30
	PlaySound "vo_mode_transition", 0, 1
	CheckWizard
	UpdateLights
End Sub

Function ModesMastered()
	Dim i : ModesMastered = 0
	For i = 0 To 5
		If (ModesDone And 2 ^ i) <> 0 Then ModesMastered = ModesMastered + 1
	Next
End Function

Function WizardReady()
	Dim sc, loopScale, req
	WizardReady = False
	If Upg(7) >= 2 Then WizardReady = True : Exit Function
	loopScale = 1 + WizCount * 0.5
	If Upg(7) >= 1 Then sc = 0.5 Else sc = 1
	If Upg(7) >= 1 Then req = 3 Else req = 6
	If ModesMastered() < req Then Exit Function
	If RampHits < Max(4, Int(18 * loopScale * sc + 0.5)) Then Exit Function
	If PortalsUsed < Max(1, Int(3 * loopScale * sc + 0.5)) Then Exit Function
	If MbCount < Max(1, Int(2 * loopScale * sc + 0.5)) Then Exit Function
	If Missions < Max(1, Int(2 * loopScale * sc + 0.5)) Then Exit Function
	WizardReady = True
End Function

Function Max(a, b)
	If a > b Then Max = a Else Max = b
End Function

Function WizardLine()
	WizardLine = "WIZARD " & ModesMastered() & "/6 MODES"
End Function

Sub CheckWizard()
	If WizT = 0 And WizardReady() And Not WizNotified Then
		WizNotified = True
		PlaySound "vo_wizard_mode", 0, 1
		ShowMsg "WIZARD MODE QUALIFIED!", "SHOOT VAULT OR MOUTH", "g", 30
	End If
	UpdateLights
End Sub

Sub StartWizard(force)
	If Not force And Not WizardReady() Then
		ShowMsg "WIZARD LOCKED", WizardLine(), "m", 20
		Exit Sub
	End If
	WizT = 220 : WizJackpots = 0 : SourceT = 0
	PostUp(0) = True : PostUp(1) = True
	PlaySound "vo_wizard_mode", 0, 1
	LaunchMultiball 4, 5
	ShowMsg "RETRO WIZARD MODE", "4-BALL 5X - RAMPS SURGE", "m", 40
End Sub

Sub EndWizard()
	Dim bonus
	WizT = 0
	WizCount = WizCount + 1 : PrismVictory = True
	ModesDone = 0 : ModeObj = Array(0, 0, 0, 0, 0, 0) : WizNotified = False
	bonus = 40000 + Max(4, WizJackpots) * 5000
	Award bonus, "", True
	PlaySound "vo_wizard_complete", 0, 1
	ShowMsg "RETRO WIZARD COMPLETE!", WizJackpots & " SURGES +" & FormatNumber(bonus, 0), "y", 40
	UpdateLights
End Sub

Sub StartSource(force)
	If Not force And SourceCharge < 100 Then
		ShowMsg "SOURCE " & Int(SourceCharge) & "%", "CHARGE TO 100%", "v", 20
		Exit Sub
	End If
	SourceCharge = 0
	Mode = 5 : ArtPf = 2 : ArtBg = 2 : Style = 1 : ArtSet 2, 2, 1 : OverlaySet 5
	SourceT = 250
	LaunchMultiball 4, 4
	ModeObjective "PRISMATIC SOURCE"
	PlaySound "vo_mode_prismatic_source", 0, 1
	ShowMsg "PRISMATIC SOURCE", "4-BALL 3X SCORING", "m", 40
End Sub

'---------------------------------------------------------------- multiball (launchMultiball)
' kind: 1 portal 2-ball, 2 trinity 3-ball, 3 quad 4-ball, 4 prismatic source, 5 retro wizard
Sub LaunchMultiball(n, kind)
	Dim need
	MbCount = MbCount + 1
	MbMode = kind
	SaverT = 0
	need = n - LiveBalls()
	If need > 0 Then PendingQ = PendingQ + need : PendingT = 20
	If VaultT < 200 Then VaultT = 200
	Vault.Enabled = True
	OpenGrotto 200
	OpenMouth 160
	If kind = 5 Then
		SetPhys 3, 180
	ElseIf kind = 4 Then
		SetPhys 4, 180
	ElseIf n >= 3 Then
		SetPhys 3, 180
	Else
		SetPhys 1, 180
	End If
	PlaySound "vo_multiball", 0, 1
	If kind <= 3 Then ShowMsg n & "-BALL MULTIBALL!", "SHOOT THE MOUTH FOR JACKPOTS", "c", 35
	UpdateLights
End Sub

'---------------------------------------------------------------- the guardian (handleCreatureMouthCapture)
Sub OpenMouth(ticks)
	If Not MouthOpen Then
		PlaySound "sfx_chime", 0, 0.8
		If GameOn And MbMode = 0 And Not EbLit Then PlaySound "vo_mouth_open", 0, 1
	End If
	MouthOpen = True : MouthHits = 0
	If MouthT < ticks Then MouthT = ticks
	Mouth.Enabled = True
	JawShow True
	LMouth.State = 2
End Sub

Sub CloseMouth()
	MouthOpen = False : MouthT = 0
	Mouth.Enabled = False
	JawShow False
	LMouth.State = 0
End Sub

Sub Guardian_Hit()
	PlaySound "sfx_bumper", 0, 0.9
	If Not GameOn Then Exit Sub
	BoardCollect 2
	If Mode = 2 Then Award 3750, "GUARDIAN", True Else Award 1500, "GUARDIAN", True
	AddPortal 12 : AddSource 8
	Mission 0 : Mission 3 : Mission 1
	Storm
	If Not MouthOpen Then
		MouthHits = MouthHits + 1
		If MouthHits >= IIf(LiveBalls() >= 2 Or WizT > 0, 1, 2) Then
			OpenMouth 160
			ShowMsg "GUARDIAN MOUTH OPEN!", IIf(LiveBalls() >= 2, "SHOOT THE JAWS FOR JACKPOT", "SHOOT THE MOUTH"), "c", 25
		Else
			ShowMsg "1 MORE HIT", "OPENS THE MOUTH", "c", 12
		End If
	End If
End Sub

Sub Mouth_Hit()
	Hold 0, 9
	MouthShots = MouthShots + 1
	PlaySound "sfx_magnet", 0, 0.8
	If WizT = 0 And WizardReady() Then
		StartWizard False
	End If
	BoardCollect 2
	Mission 0 : Mission 3
	AddPortal 35 : AddSource 28
	If EbLit And EbT > 0 And ExtraEarned < 2 Then
		ExtraEarned = ExtraEarned + 1 : MaxBalls = MaxBalls + 1
		EbLit = False : EbT = 0 : EbBits = 0 : EbStreak = 0
		Award 75000, "", True
		PlaySound "vo_extra_ball", 0, 1
		ShowMsg "EXTRA BALL EARNED!", "+1 BALL - 75,000", "y", 40
		UpdateLights
		Exit Sub
	End If
	If LiveBalls() >= 2 Then
		MbBonus = Min(4, MbBonus + 1)
		SetPhys Array(4, 1, 2, 3)(MouthShots Mod 4), 220
		Award 20000, "", True
		If MbBonus >= 4 Then PrismVictory = True
		PlaySound "vo_mouth_jackpot", 0, 1
		ShowMsg "PRISMATIC JACKPOT " & Min(8, LiveBalls() + Int(MbBonus)) & "X", PhysLabel(), "m", 30
	Else
		Award 15000, "", True
		SetPhys 1, 160
		If Not VaultOpen Then OpenVault False Else VaultLock "GUARDIAN MOUTH"
		ShowMsg "WAVE-PARTICLE SPLIT!", "VAULT OPEN - TURBO FLIPPERS", "c", 30
	End If
	UpdateLights
End Sub

'---------------------------------------------------------------- vault, grotto, caves
Sub OpenVault(quiet)
	VaultRamps = VaultRampsNeeded() : VaultOpen = True
	Vault.Enabled = True
	If Not quiet Then
		PlaySound "vo_vault_open", 0, 1
		ShowMsg "VAULT OPEN!", "SHOOT VAULT - LOCK " & Min(3, Locks + 1) & "/3", "g", 30
	End If
	UpdateLights
End Sub

Sub OpenGrotto(ticks)
	If GrottoT < ticks Then GrottoT = ticks
	Grotto.Enabled = True
	UpdateLights
End Sub

Sub Vault_Hit()
	Hold 1, 7
	PlaySound "sfx_magnet", 0, 0.8
	TrapShot "UNDERGROUND VAULT"
	If WizT = 0 And WizardReady() Then
		StartWizard False
	Else
		VaultLock "UNDERGROUND VAULT"
	End If
End Sub

Sub Grotto_Hit()
	Hold 2, 7
	PlaySound "sfx_magnet", 0, 0.8
	TrapShot "OBSIDIAN GROTTO"
	DiscoverCave 1
	If LiveBalls() = 1 And Traps Mod 4 = 0 Then StartVideo
End Sub

Sub TrapShot(label)
	Traps = Traps + 1
	If ArtPf = 4 Then Award 6500, label, True Else Award 5000, label, True
	AddPortal 25
End Sub

Sub VaultLock(label)
	Dim vm
	If Mode = 1 Then vm = 2 Else vm = 1
	AddSource 18
	If LiveBalls() >= 2 Or MbMode <> 0 Then
		Award 25000 * vm, "", True
		ShowMsg "VAULT REFRACTION BONUS!", "SHOOT THE CRYSTAL JAWS", "y", 25
		Exit Sub
	End If
	Locks = Min(3, Locks + 1)
	VaultOpen = False : VaultRamps = 0 : VaultT = 0 : Vault.Enabled = False
	If Locks = 1 Then
		Award 5000 * vm, "", True
		PlaySound "vo_ball_locked", 0, 1
		ShowMsg "BALL 1 LOCKED!", "HIT " & VaultRampsNeeded() & " RAMPS - LOCK 2", "c", 30
	ElseIf Locks = 2 Then
		Award 8000 * vm, "", True
		PlaySound "vo_ball_locked", 0, 1
		ShowMsg "BALL 2 LOCKED!", "HIT " & VaultRampsNeeded() & " RAMPS - MULTIBALL", "y", 30
	Else
		Locks = 0 : VaultRamps = 0
		LaunchMultiball 3, 2
		ShowMsg "3-BALL TRINITY MULTIBALL!", "RAMPS STACK THE MULTIPLIER", "g", 35
	End If
	UpdateLights
End Sub

Sub DiscoverCave(i)
	Dim first, cm
	first = (Caves And 2 ^ i) = 0
	Caves = Caves Or 2 ^ i
	BoardCollect 8 + i
	If Mode = 2 Then cm = 2 Else cm = 1
	If first Then Award 9500 * cm, "", True Else Award 4500 * cm, "", True
	If first Then
		If SourceT = 0 And Mode <> 2 Then SetMode 2, False
		PlaySound "vo_mode_crystal_cavern", 0, 1
		ShowMsg "CAVE: " & Array("CRYSTAL CAVERN", "OBSIDIAN GROTTO")(i), "MISSION & CLUE UNLOCKED", "v", 30
		UncoverClue
	End If
	If MisIdx < 0 Then StartMission
End Sub

'---------------------------------------------------------------- missions
Sub StartMission()
	If MisIdx >= 0 Then Exit Sub
	MisIdx = NextMission Mod 5 : NextMission = NextMission + 1
	MisProg = 0 : MisT = MisTime(MisIdx)
	PlaySound MisVO(MisIdx), 0, 1
	ShowMsg "MISSION: " & MisTitle(MisIdx), MisGoal(MisIdx) & " SHOTS", "c", 35
End Sub

' kind: 0 sculpture, 1 switch, 2 ramp, 3 center ramp, 4 portal
Sub Mission(kind)
	Dim hit, bonus, title
	If MisIdx < 0 Or Not GameOn Then Exit Sub
	hit = False
	Select Case MisIdx
		Case 0 : hit = (kind = 0 Or kind = 3)
		Case 1 : hit = (kind = 1)
		Case 2 : hit = (kind = 2 Or kind = 3)
		Case 3 : hit = (kind = 0)
		Case 4 : hit = (kind = 4)
	End Select
	If Not hit Then Exit Sub
	MisProg = MisProg + 1
	If MisIdx = 1 Then Award 1200, "", False
	If MisProg >= MisGoal(MisIdx) Then
		Missions = Missions + 1
		bonus = MisReward(MisIdx)
		If MisIdx = 0 Then bonus = Int(bonus * (0.5 + 0.5 * MisT / MisTime(0)))
		title = MisTitle(MisIdx)
		MisIdx = -1
		AddSource 24
		Award bonus, "", True
		ModeObjective title
		ShowMsg "MISSION CLEAR!", title & " +" & FormatNumber(bonus, 0), "g", 30
		If Missions Mod 2 = 1 Then UncoverClue
	End If
End Sub

'---------------------------------------------------------------- ramps (completeRampShot)
Sub RampLIn_Hit() : RampEnter 0 : End Sub
Sub RampCIn_Hit() : RampEnter 1 : End Sub
Sub RampRIn_Hit() : RampEnter 2 : End Sub

Sub RampEnter(r)
	Dim dx, dy, l, along, sp
	dx = RampPX(r)(1) - RampPX(r)(0) : dy = RampPY(r)(1) - RampPY(r)(0)
	l = Sqr(dx * dx + dy * dy) : dx = dx / l : dy = dy / l
	along = ActiveBall.VelX * dx + ActiveBall.VelY * dy
	sp = Sqr(ActiveBall.VelX ^ 2 + ActiveBall.VelY ^ 2)
	' web: moving up the ramp (vy < -360 px/s), along it, faster than 460 px/s
	If ActiveBall.VelY > -360 * K Or sp < 0.01 Then Exit Sub
	If along / sp < 0.6 Or along < 400 * K Then Exit Sub
	Select Case r
		Case 0 : RampLIn.DestroyBall
		Case 1 : RampCIn.DestroyBall
		Case 2 : RampRIn.DestroyBall
	End Select
	BIP = BIP - 1
	StartRide r, along
	PlaySound "sfx_ramp", 0, 0.7
End Sub

Sub StartRide(r, speed)
	Dim i
	RideQ(r) = RideQ(r) + 1
	For i = 0 To 2
		If RideRamp(i) < 0 Then
			RideRamp(i) = r : RideU(i) = 0
			RideT(i) = Max(12, Min(26, speed))   ' VPU per 10 ms along the path
			Exit For
		End If
	Next
End Sub

Sub RampExit(r)
	RideQ(r) = RideQ(r) - 1
	BIP = BIP + 1
	Select Case r
		Case 0 : RampLOut.CreateBall : RampLOut.Kick 186, 6
		Case 1 : RampCOut.CreateBall : RampCOut.Kick 174, 6
		Case 2 : RampROut.CreateBall : RampROut.Kick 173, 6
	End Select
	RampShot r
End Sub

Sub RampShot(r)
	Dim artMult, rush, prevRamp, comboPts, label, req
	RampHits = RampHits + 1 : RampCombos = RampCombos + 1
	If ArtPf = 2 Then artMult = 1.25 Else artMult = 1
	rush = (1 + Upg(0) * 0.35) : If Mode = 0 Then rush = rush * 2.5
	If LiveBalls() >= 2 Then MbBonus = Min(4, MbBonus + 0.5)
	' extra ball: all three banks done, then chain 3 (+1 per extra ball) ramps
	If EbBits = 7 And Not EbLit And ExtraEarned < 2 Then
		EbStreak = EbStreak + 1 : req = 3 + ExtraEarned
		If EbStreak >= req Then LightExtraBall Else ShowMsg "EB RAMP " & EbStreak & "/" & req, "", "y", 12
	End If
	If WizT > 0 Then
		WizJackpots = WizJackpots + 1
		Award 16000 * artMult * ShotMult, "", True
		PlaySound "vo_wizard_jackpot", 0, 1
		ShowMsg "DISPERSION SURGE #" & WizJackpots, "5X SPECTRUM BONUS", "y", 25
	Else
		If RampComboT > 0 Then prevRamp = LastRamp Else prevRamp = -1
		RampsInCombo = RampsInCombo Or 2 ^ r
		RampComboT = 48 : LastRamp = r
		comboPts = 0 : label = "RAMP X" & RampCombos
		If RampsInCombo = 7 Then
			ShotMult = Min(5, ShotMult + 2) : ShotMultT = 110 : comboPts = 15000
			RampsInCombo = 0 : AddSource 16
			ShowMsg "FULL PERIMETER TRIFECTA!", "ALL 3 RAMPS - " & ShotMult & "X SHOT MULT", "y", 25
		ElseIf prevRamp >= 0 And prevRamp <> r Then
			ShotMult = Min(5, ShotMult + 1) : ShotMultT = 95
			If (prevRamp = 0 And r = 2) Or (prevRamp = 2 And r = 0) Then
				comboPts = 4500 : ShowMsg "CROSSOVER RAMP COMBO!", "SHOT MULT " & ShotMult & "X", "c", 20
			Else
				comboPts = 6000 : ShowMsg "SPECTRUM SPIRAL CHAIN!", "SHOT MULT " & ShotMult & "X", "c", 20
			End If
		End If
		Award ((3000 + RampCombos * 600) + comboPts) * artMult * rush * ShotMult, label, True
	End If
	AddPortal 20 : AddSource 8
	BoardCollect 4 + r
	If r = 1 Then Mission 3 Else Mission 2
	If RampCombos Mod 6 = 0 Then ModeObjective "RAMP COMBO"
	If r = 1 And SourceCharge >= 100 And LiveBalls() = 1 And MbMode = 0 And SourceT = 0 And WizT = 0 Then
		StartSource False
		Exit Sub
	End If
	If RampCombos Mod 5 = 0 And StormT = 0 And WizT = 0 Then StartStorm
	' secrets: 5, 10 and 15 ramps
	If RampHits >= 5 Then Egg 4
	If RampHits >= 10 Then Egg 5
	If RampHits >= 15 Then Egg 6
	If WizT = 0 Then VaultRampProgress
	UpdateLights
End Sub

Sub VaultRampProgress()
	Dim req, remain
	req = VaultRampsNeeded()
	If VaultOpen Then
		ShowMsg "VAULT OPEN", "LOCK THE BALL!", "g", 15
		Exit Sub
	End If
	VaultRamps = Min(req, VaultRamps + 1)
	remain = req - VaultRamps
	If remain <= 0 Then
		OpenVault False
	Else
		If LiveBalls() < 2 Then
			If Locks >= 2 Then
				If remain <= 3 Then PlaySound "vo_ramp_mb_" & remain & "_left", 0, 1
			ElseIf VaultRamps <= 3 Then
				PlaySound "vo_ramp_" & VaultRamps, 0, 1
			ElseIf remain = 1 Then
				PlaySound "vo_ramp_4", 0, 1
			End If
		End If
		If Locks >= 2 Then ShowMsg "RAMP " & VaultRamps & "/" & req, remain & " MORE - MULTIBALL", "y", 18 Else ShowMsg "RAMP " & VaultRamps & "/" & req, remain & " MORE - VAULT", "y", 18
	End If
End Sub

Sub LightExtraBall()
	If ExtraEarned >= 2 Then Exit Sub
	EbLit = True : EbT = 120
	OpenMouth 130
	PlaySound "vo_mouth_open", 0, 1
	ShowMsg "EXTRA BALL LIT - 12S!", "SHOOT THE OPEN MOUTH", "y", 35
	UpdateLights
End Sub

Sub EbBank(bit)
	If ExtraEarned >= 2 Or EbLit Then Exit Sub
	EbBits = EbBits Or bit
	If EbBits = 7 Then ShowMsg "EB: CHAIN " & (3 + ExtraEarned) & " RAMPS!", "", "y", 20
End Sub

'---------------------------------------------------------------- meteor storm (every 5th ramp combo)
Sub StartStorm()
	StormT = 180 : StormCombo = 0 : StormCool = 550
	PlaySound "vo_meteor_storm", 0, 1
	ShowMsg "COSMIC METEOR STORM!", "SMASH THE PRISM DEBRIS", "c", 30
End Sub

' during a storm the bumpers, spinners and the guardian smash the falling debris
Sub Storm()
	If StormT <= 0 Then Exit Sub
	StormCombo = StormCombo + 1
	Award 2500 + StormCombo * 1200, "METEOR X" & StormCombo, True
	AddPortal 15 : AddSource 12
End Sub

'---------------------------------------------------------------- bumpers, slings, spinners, lanes
Sub BumperPrism_Hit() : Bump : End Sub
Sub BumperPulse_Hit() : Bump : End Sub
Sub BumperVolt_Hit() : Bump : End Sub
Sub Bump()
	Dim pts
	PlaySound "sfx_bumper", 0, 0.8
	pts = 650 + Upg(1) * 250
	If ArtPf = 1 Then pts = pts * 1.25
	If Mode = 3 Then Award pts * 3, "OVERDRIVE!", False Else Award pts, "", False
	Mission 1 : AddPortal 9 : AddSource 3
	Storm
End Sub

Sub LeftSling_Slingshot() : Sling : End Sub
Sub RightSling_Slingshot() : Sling : End Sub
Sub Sling()
	Dim tier, m, crossed
	PlaySound "sfx_sling", 0, 0.7
	If Not GameOn Then Exit Sub
	SlingHits = SlingHits + 1
	tier = Min(4, Int(SlingHits / 5)) : m = 1 + tier
	crossed = tier > SlingTier And SlingHits Mod 5 = 0
	SlingTier = tier
	SlingBank = SlingBank + 350 * m
	Award 450 * m, "", True
	Mission 1 : AddSource 2
	If crossed Then
		If tier = 2 Or tier = 4 Then Mult = Min(8, Mult + 1)
		Award tier * 2500, "", True
		ShowMsg "SLINGSHOT " & m & "X TIER!", "BANK +" & FormatNumber(SlingBank, 0), "m", 20
	End If
End Sub

Sub SpinnerL_Spin() : SpinTick 0 : End Sub
Sub SpinnerR_Spin() : SpinTick 1 : End Sub
Dim SpinLast(1)
Sub SpinTick(side)
	PlaySound "sfx_spinner", 0, 0.4
	If GameTime - SpinLast(side) > 450 Then SpinnerPass side
	SpinLast(side) = GameTime
	If Mode = 3 Then Award 750 * ShotMult, "", False Else Award 250 * ShotMult, "", False
	AddPortal 2 : AddSource 1
End Sub

' a pass through a spinner (web: a hit faster than 140 px/s): twin spinner combos
Sub SpinnerPass(side)
	If LastSpin >= 0 And LastSpin <> side And TwinT > 0 Then
		ShotMult = Min(5, ShotMult + 1) : ShotMultT = 140
		TwinT = 0 : LastSpin = -1
		Award 5000 * ShotMult, "", True
		ShowMsg "TWIN SPINNER RIP!", "SHOT MULTIPLIER " & ShotMult & "X", "y", 20
	Else
		LastSpin = side : TwinT = 45
	End If
	BoardCollect 3
	Storm
End Sub

Sub LaneE_Hit() : EvoLane 0 : End Sub
Sub LaneV_Hit() : EvoLane 1 : End Sub
Sub LaneO_Hit() : EvoLane 2 : End Sub
Sub EvoLane(i)
	Dim isSuper, pts, bonus
	PlaySound "sfx_lane", 0, 0.8
	If Not GameOn Then Exit Sub
	EvoLit = EvoLit Or 2 ^ i
	If SkillT > 0 Then
		isSuper = (i = SkillLane)
		SkillT = 0
		SkillStreak = SkillStreak + 1
		If isSuper And Precision Then PrecisionShots = PrecisionShots + 1
		AddPortal IIf(isSuper And Precision, 45, IIf(isSuper, 30, 20))
		AddSource IIf(isSuper And Precision, 35, IIf(isSuper, 25, 15))
		If isSuper Then Mult = Min(8, Mult + 1)
		If isSuper And Precision Then
			Award 30000, "", True : PlaySound "vo_super_skill", 0, 1
			ShowMsg "PRECISION SKILL SHOT!", "+30,000 MULT " & Mult & "X", "g", 30
			Egg 0
		ElseIf isSuper Then
			Award 20000, "", True : PlaySound "vo_super_skill", 0, 1
			ShowMsg "SUPER SKILL SHOT!", "+20,000 MULT " & Mult & "X", "y", 30
		Else
			Award 10000, "", True : PlaySound IIf(Rnd < 0.5, "vo_skill_shot", "vo_skill_shot_2"), 0, 1
			ShowMsg "SKILL SHOT!", "+10,000 LAUNCH BONUS", "y", 30
		End If
		If SkillStreak >= 2 Then Egg 1
		If SkillStreak >= 3 Or PrecisionShots >= 2 Then Egg 2
	Else
		SkillStreak = 0
		Award 750, Array("E", "V", "O")(i), False
	End If
	Mission 1 : AddPortal 10 : AddSource 6
	If EvoLit = 7 Then
		Mult = Min(8, Mult + 1) : EvoLit = 0
		EbBank 1
		BoardCollect 0
		If ArtPf = 7 Then bonus = 13000 Else bonus = 10000
		Award bonus, "", True
		OpenGrotto 400 : AddSource 30
		ShowMsg "E-V-O REFRACTION BONUS", "MULT " & Mult & "X - GROTTO OPEN", "g", 30
	End If
	EvoLights
End Sub

Sub RotateEvo(d)
	If d > 0 Then
		EvoLit = ((EvoLit * 2) And 7) Or ((EvoLit And 4) \ 4)
	Else
		EvoLit = (EvoLit \ 2) Or ((EvoLit And 1) * 4)
	End If
	EvoLights
End Sub

Sub EvoLights()
	Dim i, l
	For i = 0 To 2
		Set l = Array(LE, LV, LO)(i)
		If (EvoLit And 2 ^ i) <> 0 Then
			l.State = 1
		ElseIf SkillT > 0 And i = SkillLane Then
			l.State = 2
		Else
			l.State = 0
		End If
		EvoBoxSet i, (EvoLit And 2 ^ i) <> 0
	Next
End Sub

'---------------------------------------------------------------- B-A-L-L-S drops, S-T-E-E-L standups, pop-up targets
Sub Balls0_Hit() : BallsHit 0 : End Sub
Sub Balls1_Hit() : BallsHit 1 : End Sub
Sub Balls2_Hit() : BallsHit 2 : End Sub
Sub Balls3_Hit() : BallsHit 3 : End Sub
Sub Balls4_Hit() : BallsHit 4 : End Sub

Sub SetDrop(i, down)
	Dim t : Set t = Array(Balls0, Balls1, Balls2, Balls3, Balls4)(i)
	t.IsDropped = down
	If down Then DropVis i, -60 Else DropVis i, 0
	Array(LB0, LB1, LB2, LB3, LB4)(i).State = IIf(down, 1, 0)
End Sub

Sub DropVis(i, z)
	Select Case i
		Case 0 : V0_Set z, 0
		Case 1 : V1_Set z, 0
		Case 2 : V2_Set z, 0
		Case 3 : V3_Set z, 0
		Case 4 : V4_Set z, 0
	End Select
End Sub

Function TargetBonus()
	TargetBonus = 1
	If ArtPf = 3 Then TargetBonus = 1.25
	If Mode = 2 Then TargetBonus = TargetBonus * 2.5
	If Mode = 4 Then TargetBonus = TargetBonus * 2
End Function

Function BankBonus()
	BankBonus = 1
	If Mode = 2 Then BankBonus = 2.5
	If Mode = 4 Then BankBonus = 2
End Function

Sub BallsHit(i)
	PlaySound "sfx_drop", 0, 0.8
	SetDrop i, True
	If Not GameOn Then Exit Sub
	Award 800 * TargetBonus(), Array("B", "A", "L", "L", "S")(i), True
	Mission 1 : AddPortal 12 : AddSource 6
	BallsLit = BallsLit Or 2 ^ i
	If WizT > 0 Then WizJackpots = WizJackpots + 1 : Award 10000, "WIZARD TARGET!", True
	If BallsLit = 31 Then
		BoardCollect 1
		Award 12000 * BankBonus(), "", True
		OpenGrotto 550
		EbBank 2
		BallsLit = 0
		ModeObjective "BALLS BANK"
		ShowMsg "B-A-L-L-S DISPERSION BONUS", "GROTTO OPEN", "y", 25
		DiscoverCave 0
		ResetDropsT = 15
	End If
End Sub

Dim ResetDropsT

Sub Steel0_Hit() : SteelHit 0 : End Sub
Sub Steel1_Hit() : SteelHit 1 : End Sub
Sub Steel2_Hit() : SteelHit 2 : End Sub
Sub Steel3_Hit() : SteelHit 3 : End Sub
Sub Steel4_Hit() : SteelHit 4 : End Sub

Sub SteelHit(i)
	Dim n, j
	PlaySound "sfx_target", 0, 0.8
	If Not GameOn Then Exit Sub
	Award 800 * TargetBonus(), Array("S", "T", "E", "E", "L")(i), True
	Mission 1 : AddPortal 12 : AddSource 6
	SteelLit = SteelLit Or 2 ^ i
	If WizT > 0 Then WizJackpots = WizJackpots + 1 : Award 10000, "WIZARD TARGET!", True
	n = 0
	For j = 0 To 4
		If (SteelLit And 2 ^ j) <> 0 Then n = n + 1
	Next
	If n = 2 Then OpenGrotto 450
	If n = 5 Then
		BoardCollect 7
		Award 15000 * BankBonus(), "", True
		AddPortal 100
		OpenGrotto 550
		EbBank 4
		SteelLit = 0
		ModeObjective "STEEL BANK"
		ShowMsg "S-T-E-E-L REFLECTION BONUS", "PORTALS CHARGED - GROTTO OPEN", "c", 25
	End If
	UpdateLights
End Sub

Sub PopT0_Hit() : PopHit 0 : End Sub
Sub PopT1_Hit() : PopHit 1 : End Sub
Sub PopT2_Hit() : PopHit 2 : End Sub
Sub PopT3_Hit() : PopHit 3 : End Sub

Sub SetPop(i, up)
	Dim t : Set t = Array(PopT0, PopT1, PopT2, PopT3)(i)
	t.Collidable = up
	If up Then PopAnim(i) = 0 Else PopAnim(i) = 1
End Sub

Sub PopHit(i)
	Dim fin, pts, j, any
	PlaySound "sfx_bumper", 0, 0.6
	If Not GameOn Then Exit Sub
	PopHits(i) = PopHits(i) + 1
	PopMomentum = Min(4, PopMomentum + 1)
	fin = PopHits(i) >= 2
	If fin Then pts = 6000 + PopMomentum * 1000 Else pts = 2500 + PopMomentum * 500
	Award pts, IIf(fin, "POP SHATTER", "POP TARGET"), fin
	AddPortal IIf(fin, 14, 8) : AddSource IIf(fin, 7, 4)
	Mission 1
	' the pop-up target kicks the ball away
	ActiveBall.VelX = ActiveBall.VelX * 1.2 : ActiveBall.VelY = ActiveBall.VelY * 1.2
	If fin Then
		SetPop i, False
		any = False
		For j = 0 To 3
			If PopHits(j) < 2 Then any = True
		Next
		If Not any Then
			PopRespawnT = 55
			Award 20000, "", True
			ShowMsg "PRISM MATRIX CLEARED!", "+20,000 OPTICAL BONUS", "c", 25
		End If
	End If
End Sub

'---------------------------------------------------------------- portals, flux trap, side save posts, magnet save
Sub PortalA_Hit() : Warp 0 : End Sub
Sub PortalO_Hit() : Warp 1 : End Sub

Sub Warp(src)
	Dim pts, gb
	If src = 0 Then PortalA.DestroyBall Else PortalO.DestroyBall
	PortalA.Enabled = False : PortalO.Enabled = False : PortalCool = 15
	If src = 0 Then PortalO.CreateBall : PortalO.Kick 238, 720 * K + Upg(5) * 110 * K Else PortalA.CreateBall : PortalA.Kick 116, 720 * K + Upg(5) * 110 * K
	PlaySound "sfx_portal", 0, 0.9
	If SourceT = 0 Then
		If Mode = 4 Then PortalCharge = 40 Else PortalCharge = 15
	End If
	PortalsUsed = PortalsUsed + 1
	BoardCollect 6
	Mission 4
	If ArtPf = 0 Then pts = 1.25 Else pts = 1
	If Mode = 4 Then gb = 2.5 Else gb = 1
	Award Int(4500 * (1 + Upg(5) * 0.5) * pts * gb), "PORTAL WARP!", True
	AddSource 14
	If Mode = 4 Then
		Dim i
		For i = 0 To 4 : SetDrop i, False : Next
		BallsLit = 0
	End If
	If LiveBalls() = 1 And MbMode = 0 Then
		If SourceCharge >= 100 And SourceT = 0 Then
			StartSource False
		ElseIf Locks >= 2 And RampHits >= 18 Then
			LaunchMultiball 4, 3
		ElseIf Locks >= 2 And RampHits >= 12 Then
			LaunchMultiball 2, 1
		Else
			ShowMsg "PORTAL WARP!", IIf(src = 0, "ALPHA - OMEGA", "OMEGA - ALPHA"), "c", 15
		End If
	End If
	PortalLights
End Sub

Sub PortalLights()
	Dim on1
	on1 = (PortalCharge >= 100 Or SourceT > 0)
	If PortalCool > 0 Then on1 = False
	PortalA.Enabled = on1 : PortalO.Enabled = on1
	LPortalA.State = IIf(on1, 2, 0) : LPortalO.State = IIf(on1, 2, 0)
End Sub

Sub FluxTrap_Hit()
	Hold 3, 9
	FluxTrap.Enabled = False
	PlaySound "sfx_magnet", 0, 0.9
	LFlux.State = 2
	ShowMsg "LORENTZ FLUX TRAP", "MAGNETIC HOLD CHARGING", "c", 12
End Sub

Sub SaveL_Hit() : SidePost 0 : End Sub
Sub SaveR_Hit() : SidePost 1 : End Sub
Sub SidePost(side)
	If Not GameOn Or Not PostUp(side) Or LiveBalls() > 1 Or MbMode <> 0 Then Exit Sub
	If ActiveBall.VelY < 0 Then Exit Sub
	PostUp(side) = False
	ActiveBall.VelX = IIf(side = 0, 235, -235) * K : ActiveBall.VelY = -790 * K
	SideSaves = SideSaves + 1
	PlaySound "sfx_sling", 0, 1 : PlaySound "vo_side_lane_save", 0, 1
	Award 3500, "", True
	ShowMsg "SIDE LANE SAVE!", IIf(side = 0, "LEFT", "RIGHT") & " POST KICKBACK", "g", 20
	UpdateLights
End Sub

Sub MagnetZone_Hit()
	If Not GameOn Or Magnet <= 0 Or LiveBalls() > 1 Or MbMode <> 0 Then Exit Sub
	If ActiveBall.VelY <= 0 Then Exit Sub
	Magnet = Magnet - 1
	ActiveBall.VelY = -880 * K
	ActiveBall.VelX = (X(250) - ActiveBall.X) * 3.5 / (25 / 12) * K
	PlaySound "sfx_portal", 0, 0.9 : PlaySound "vo_ball_saved", 0, 1
	ShowMsg "MAGNET SAVE!", "COIL KICKBACK", "g", 20
End Sub

' holds: 0 mouth, 1 vault, 2 grotto, 3 flux trap
Sub Hold(i, ticks)
	HoldT(i) = ticks
End Sub

Sub ReleaseHold(i)
	Select Case i
		Case 0 : Mouth.Kick 180, 6 : CloseMouthLater = 5
		Case 1 : Vault.Kick 30, 439 * K
		Case 2 : Grotto.Kick 330, 439 * K
		Case 3
			FluxTrap.Kick 227, (940 + Min(240, FluxCaptures * 34)) * K
			FluxCaptures = FluxCaptures + 1
			Award 2500 * ShotMult, "FLUX RELEASE!", True
			AddPortal 12 : AddSource 8
			FluxCool = 22 : LFlux.State = 0
	End Select
	PlaySound "sfx_kickout", 0, 0.6
End Sub
Dim CloseMouthLater, FluxCaptures

'---------------------------------------------------------------- secrets and easter eggs (secrets.ts)
Sub Egg(i)
	If (Eggs And 2 ^ i) <> 0 And i <> 0 Then Exit Sub
	Eggs = Eggs Or 2 ^ i
	Select Case i
		Case 0
			If Not VaultOpen Then VaultRampProgress Else OpenGrotto 450
		Case 1
			OpenVault True : SetPhys 1, 200
			Award 25000, "", True
			ShowMsg "SECRET VAULT SURGE", "VAULT OPEN - TURBO FLIPPERS", "g", 30
		Case 2
			PortalCharge = 100 : AddSource 40 : PostUp(0) = True : PostUp(1) = True
			Award 35000, "", True
			If LiveBalls() < 2 Then PendingQ = PendingQ + 1 : PendingT = 20 : MbMode = 1
			PlaySound "vo_multiball", 0, 1
			ShowMsg "PRISM OVERCLOCK!", "SECRET 2-BALL MULTIBALL", "m", 30
		Case 3
			Award 15000, "", True
			UncoverClue
			ShowMsg "CHROME RESONANCE", "+15,000 - CLUE UNLOCKED", "c", 30
		Case 4
			OpenGrotto 450 : Award 20000, "", True : UncoverClue
			PlaySound "vo_ramp_easter_5", 0, 1
			ShowMsg "PRISM ECHO CHAMBER", "GROTTO OPEN - CLUE", "c", 30
		Case 5
			OpenMouth 160 : PortalCharge = 100 : PostUp(0) = True : PostUp(1) = True : SetPhys 4, 150
			Award 40000, "", True
			PlaySound "vo_ramp_easter_10", 0, 1
			ShowMsg "CHROMATIC OVERDRIVE", "MOUTH OPEN - PORTALS 100%", "m", 30
		Case 6
			Mult = Min(10, Mult + 1) : OpenVault True
			Award 75000, "", True
			PlaySound "vo_ramp_easter_15", 0, 1
			ShowMsg "MASTER RAMP VAULT", "VAULT OPEN +1X +75,000", "y", 30
	End Select
	PortalLights
	UpdateLights
End Sub

'---------------------------------------------------------------- video mode (videoMode.ts): catch the prism cores
Sub StartVideo()
	Dim i
	VideoOn = True : VideoT = 95 : VideoCur = 5.5 : VideoScore = 0
	HoldT(2) = 9999
	For i = 0 To 15
		VideoNodeX(i) = Int(((i * 37) Mod 100) / 100 * 12)
		VideoNodeY(i) = -1.5 - i * 2.2
		VideoNodeKind(i) = (i Mod 5 = 3)
		VideoNodeDone(i) = False
	Next
	LeftFlipper.RotateToStart : RightFlipper.RotateToStart
	PlaySound "vo_video_mode", 0, 1
	ShowMsg "VIDEO MODE", "STEER WITH THE FLIPPERS", "y", 0
End Sub

Sub VideoStep()
	Dim i, row, col, line, r, grid(7)
	VideoT = VideoT - 1
	If KeyL Then VideoCur = VideoCur - 0.6
	If KeyR Then VideoCur = VideoCur + 0.6
	If VideoCur < 0 Then VideoCur = 0
	If VideoCur > 11 Then VideoCur = 11
	For r = 0 To 7 : grid(r) = Space(12) : Next
	For i = 0 To 15
		If Not VideoNodeDone(i) Then
			VideoNodeY(i) = VideoNodeY(i) + 0.42
			row = Int(VideoNodeY(i))
			If row = 7 And Abs(VideoNodeX(i) - Int(VideoCur + 0.5)) <= 1 Then
				VideoNodeDone(i) = True
				If VideoNodeKind(i) Then
					PlaySound "sfx_drain", 0, 0.4
				Else
					VideoScore = VideoScore + 2500
					Award 2500, "", False
					PlaySound "sfx_chime", 0, 0.6
				End If
			ElseIf row >= 0 And row <= 6 Then
				grid(row) = Left(grid(row), VideoNodeX(i)) & IIf(VideoNodeKind(i), "@", "*") & Mid(grid(row), VideoNodeX(i) + 2)
			ElseIf row > 7 Then
				VideoNodeDone(i) = True
			End If
		End If
	Next
	col = Int(VideoCur + 0.5)
	grid(7) = Left(Space(12), col) & "^" & Space(11 - col)
	For r = 0 To 7
		LedSet 3, r, grid(r), IIf(r = 7, "y", "c")
	Next
	If VideoT <= 0 Then
		VideoOn = False
		HoldT(2) = 3
		ShowMsg "VIDEO MODE COMPLETE", "+" & FormatNumber(VideoScore, 0) & " REFLECTION BONUS", "g", 30
	End If
End Sub
Dim KeyL, KeyR

'---------------------------------------------------------------- tycoon shop (between balls)
Function UpgCost(i)
	Dim lv : lv = Upg(i)
	If lv <= 0 Then
		UpgCost = UpgBase(i)
	Else
		UpgCost = Int((UpgBase(i) + UpgStep(i) * IIf(lv = 1, 1, 3)) / 10 + 0.5) * 10
	End If
End Function

Function CheapestUpgrade()
	Dim i : CheapestUpgrade = 99999
	For i = 0 To 7
		If Upg(i) < UpgMax(i) And UpgCost(i) < CheapestUpgrade Then CheapestUpgrade = UpgCost(i)
	Next
End Function

Sub OpenShop()
	ShopOn = True : ShopSel = 0 : ShopT = 150
	PlaySound "sfx_chime", 0, 0.8
	ShopDraw
End Sub

Sub ShopDraw()
	Dim i
	LedSet 3, 0, "TYCOON SHOP P" & (AP + 1), "m"
	LedSet 3, 1, "CREDITS " & Credits, "y"
	LedSet 3, 2, UpgName(ShopSel), "c"
	LedSet 3, 3, UpgDesc(ShopSel), "w"
	If Upg(ShopSel) >= UpgMax(ShopSel) Then
		LedSet 3, 4, "LV " & Upg(ShopSel) & " MAX", "g"
	Else
		LedSet 3, 4, "LV " & Upg(ShopSel) & " COST " & UpgCost(ShopSel), IIf(Credits >= UpgCost(ShopSel), "g", "m")
	End If
	LedSet 3, 5, "L FLIP: NEXT", "w"
	LedSet 3, 6, "R FLIP: BUY", "w"
	LedSet 3, 7, "PLUNGER: PLAY", "w"
	ShowMsg "TYCOON SHOP", "CREDITS " & Credits, "m", 0
End Sub

Sub BuyUpgrade()
	Dim c
	If Upg(ShopSel) >= UpgMax(ShopSel) Then Exit Sub
	c = UpgCost(ShopSel)
	If Credits < c Then
		PlaySound "sfx_drain", 0, 0.4
		Exit Sub
	End If
	Credits = Credits - c
	Upg(ShopSel) = Upg(ShopSel) + 1
	PlaySound "sfx_jackpot", 0, 0.8
	If ShopSel = 6 Then Magnet = Upg(6)
	If ShopSel = 7 Then CheckWizard
End Sub

Sub CloseShop()
	ShopOn = False
	LedClear 3
	NextBall
End Sub

'---------------------------------------------------------------- LED panels (generated LedCells, LedCols, LedRows)
' panel 0 backbox left, 1 backbox right, 2 playfield centre, 3 cabinet wall left, 4 cabinet wall right
' text longer than its panel scrolls (a marquee), shorter text is centred
Dim ScrollTxt(4, 7), ScrollCol(4, 7), ScrollPos(4, 7)
Sub LedSet(p, row, txt, col)
	Dim t
	If row >= LedRows(p) Then Exit Sub
	t = UCase(txt)
	If Len(t) > LedCols(p) Then
		If ScrollTxt(p, row) <> t Or ScrollCol(p, row) <> col Then
			ScrollTxt(p, row) = t : ScrollCol(p, row) = col : ScrollPos(p, row) = -6
			LedDraw p, row, Left(t, LedCols(p)), col
		End If
		Exit Sub
	End If
	ScrollTxt(p, row) = ""
	LedDraw p, row, t, col
End Sub

Sub LedScrollTick()
	Dim p, r, t, n, k
	For p = 0 To 4
		For r = 0 To LedRows(p) - 1
			If ScrollTxt(p, r) <> "" Then
				ScrollPos(p, r) = ScrollPos(p, r) + 1
				t = ScrollTxt(p, r) & "   "
				k = ScrollPos(p, r) : If k < 0 Then k = 0
				k = k Mod Len(t)
				t = t & t
				LedDraw p, r, Mid(t, k + 1, LedCols(p)), ScrollCol(p, r)
			End If
		Next
	Next
End Sub

Sub LedDraw(p, row, txt, col)
	Dim t, i, cells, n, c, old, a
	n = LedCols(p)
	t = txt
	If Len(t) > n Then t = Left(t, n)
	t = Left(Space(Int((n - Len(t)) / 2)) & t & Space(n), n)
	old = LedCache(p)(row)
	If old = t & col Then Exit Sub
	a = LedCache(p) : a(row) = t & col : LedCache(p) = a
	cells = LedCells(p)
	For i = 1 To n
		c = Mid(t, i, 1)
		If InStr(" ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:/%!+-'#?()<>=*^@|&", c) = 0 Then c = " "
		cells(row * n + i - 1).Image = "G" & col & "_" & AscW(c)
	Next
End Sub

Sub LedClear(p)
	Dim r
	For r = 0 To LedRows(p) - 1 : LedSet p, r, "", "w" : Next
End Sub

Sub ShowMsg(a, b, col, ticks)
	Msg1 = a : Msg2 = b : MsgCol = col : MsgT = ticks
	If ticks = 0 Then MsgT = -1
	InfoText.Text = a & IIf(b <> "", "  " & b, "")
	LedSet 4, 6, a, col
	LedSet 4, 7, b, "w"
End Sub

Function Fmt(n)
	Fmt = FormatNumber(n, 0)
End Function

Sub UpdateDisplay()
	Dim sc2
	If GameOn Then
		ScoreText.Text = Fmt(Score)
		LedSet 0, 0, "P" & (AP + 1) & " BALL " & BallNum, "c"
		LedSet 0, 1, Mult & "X  CR " & Credits, "y"
		LedSet 1, 0, "LOCKS " & Locks & "/3", "g"
		sc2 = "VAULT " & VaultRamps & "/" & VaultRampsNeeded()
		If Len(sc2) > 10 Then sc2 = Replace(sc2, " ", "")
		If VaultOpen Then LedSet 1, 1, "VAULT OPEN", "g" Else LedSet 1, 1, sc2, "w"
		If Not PlungerHeld Then LedSet 2, 0, Mult & "X", "c"
		LedSet 2, 1, ModeShort(Mode), ModeColor(Mode)
		If Not ShopOn And Not VideoOn Then
			LedSet 3, 0, "PRISMATIC", "m"
			LedSet 3, 1, "P1 " & Fmt(IIf(AP = 0, Score, PS(0, 0))), IIf(AP = 0, "c", "w")
			If NumPlayers = 2 Then LedSet 3, 2, "P2 " & Fmt(IIf(AP = 1, Score, PS(1, 0))), IIf(AP = 1, "c", "w") Else LedSet 3, 2, "HI " & Fmt(HighScore), "v"
			LedSet 3, 3, "BALL " & BallNum & "/" & MaxBalls & " " & Mult & "X", "y"
			LedSet 3, 4, ModeName(Mode), ModeColor(Mode)
			LedSet 3, 5, ModeTag(Mode), "w"
			If MisIdx >= 0 Then
				LedSet 3, 6, "MISSION " & MisProg & "/" & MisGoal(MisIdx), "c"
				LedSet 3, 7, Int(MisT / 10) & "S LEFT", "y"
			ElseIf ShotMult > 1 Then
				LedSet 3, 6, "SHOT MULT " & ShotMult & "X", "y"
				LedSet 3, 7, PhysLabel(), "c"
			Else
				LedSet 3, 6, PhysLabel(), "c"
				LedSet 3, 7, "COMBO " & ComboChain, "w"
			End If
		End If
		LedSet 4, 0, "PORTAL " & Int(PortalCharge) & "%", IIf(PortalCharge >= 100, "c", "w")
		LedSet 4, 1, "SOURCE " & Int(SourceCharge) & "%", IIf(SourceCharge >= 100, "m", "w")
		LedSet 4, 2, "WIZARD " & ModesMastered() & "/6", IIf(WizardReady(), "g", "w")
		LedSet 4, 3, "CREDITS " & Credits, "y"
		LedSet 4, 4, "CLUES " & Clues & "/4 EB " & BitCount(EbBits) & "/3", "v"
		If WizT > 0 Then
			LedSet 4, 5, "WIZARD " & Int(WizT / 10) & "S", "m"
		ElseIf SourceT > 0 Then
			LedSet 4, 5, "SOURCE " & Int(SourceT / 10) & "S", "m"
		ElseIf StormT > 0 Then
			LedSet 4, 5, "METEOR STORM", "c"
		Else
			LedSet 4, 5, "MAGNET " & Magnet & " SAVE", "g"
		End If
	End If
End Sub

Function BitCount(v)
	Dim i : BitCount = 0
	For i = 0 To 7
		If (v And 2 ^ i) <> 0 Then BitCount = BitCount + 1
	Next
End Function

Sub AttractLeds()
	Dim ph
	ph = Int(AttractT / 40) Mod 4
	LedSet 0, 0, "PRISMATIC", "m"
	LedSet 0, 1, "BY EVO", "c"
	LedSet 1, 0, "PRESS", "y"
	LedSet 1, 1, "START", "y"
	LedSet 2, 0, "PRESS", "y"
	LedSet 2, 1, "START", "y"
	LedSet 4, 0, "PRISMATIC", "m"
	LedSet 4, 1, "ART & DESIGN", "c"
	LedSet 4, 2, "BY EVO", "c"
	LedSet 4, 3, "CC BY", "w"
	LedSet 4, 4, "HI " & Fmt(HighScore), "y"
	LedSet 4, 5, SelPlayers & "P - R MAGNA", "w"
	If ph = 0 Then
		RemixShow2
	ElseIf ph = 1 Then
		LedSet 3, 0, "6 MODES", "m"
		Dim i
		For i = 0 To 5 : LedSet 3, i + 1, ModeName(i), ModeColor(i) : Next
		LedSet 3, 7, "L MAGNA: MODE", "w"
	ElseIf ph = 2 Then
		LedSet 3, 0, "HOW TO PLAY", "m"
		LedSet 3, 1, "8 RAMPS: VAULT", "c"
		LedSet 3, 2, "3 LOCKS: MULTI", "c"
		LedSet 3, 3, "HIT GUARDIAN", "y"
		LedSet 3, 4, "SHOOT MOUTH", "y"
		LedSet 3, 5, "E-V-O: MULT", "g"
		LedSet 3, 6, "BALLS STEEL", "v"
		LedSet 3, 7, "OPEN GROTTO", "v"
	Else
		LedSet 3, 0, "TYCOON", "m"
		LedSet 3, 1, "12,000 PTS", "y"
		LedSet 3, 2, "= 1 CREDIT", "y"
		LedSet 3, 3, "SHOP BETWEEN", "c"
		LedSet 3, 4, "BALLS", "c"
		LedSet 3, 5, "2P VERSUS", "m"
		LedSet 3, 6, "START TWICE", "w"
		LedSet 3, 7, "OR R MAGNA", "w"
	End If
End Sub

Sub RemixShow2()
	LedSet 3, 0, "REMIX", "m"
	LedSet 3, 1, "PLAYFIELD", "w"
	LedSet 3, 2, ArtName(ArtPf), "c"
	LedSet 3, 3, "BACKGLASS", "w"
	LedSet 3, 4, ArtName(ArtBg), "c"
	LedSet 3, 5, StyleName(Style), "y"
	LedSet 3, 6, "L/R FLIP: ART", "w"
	LedSet 3, 7, "L MAGNA: STYLE", "w"
End Sub

'---------------------------------------------------------------- lights
Sub UpdateLights()
	Dim i
	LLock1.State = IIf(Locks >= 1, 1, 0) : LLock2.State = IIf(Locks >= 2, 1, 0) : LLock3.State = IIf(VaultOpen, 2, 0)
	LVault.State = IIf(VaultOpen Or Vault.Enabled, 2, 0) : LVaultArrow.State = LVault.State
	LGrotto.State = IIf(Grotto.Enabled, 2, 0) : LGrottoArrow.State = LGrotto.State
	LPostL.State = IIf(PostUp(0), 1, 0) : LPostR.State = IIf(PostUp(1), 1, 0)
	LShootAgain.State = IIf(SaverT > 0, 2, 0)
	LMult.State = IIf(Mult > 1, 1, 0)
	LSpec.State = IIf(SourceCharge >= 100, 2, IIf(PrismVictory, 1, 0))
	LWizard.State = IIf(WizT > 0, 2, IIf(WizardReady(), 1, 0))
	LRampC.State = IIf(SourceCharge >= 100, 2, 1)
	LRampL.State = IIf(RampComboT > 0 And LastRamp <> 0, 2, 1) : LRampR.State = IIf(RampComboT > 0 And LastRamp <> 2, 2, 1)
	LSpinL.State = IIf(TwinT > 0 And LastSpin = 1, 2, 0) : LSpinR.State = IIf(TwinT > 0 And LastSpin = 0, 2, 0)
	For i = 0 To 5
		If i = Mode Then
			Array(LM0, LM1, LM2, LM3, LM4, LM5)(i).State = 2
		Else
			Array(LM0, LM1, LM2, LM3, LM4, LM5)(i).State = IIf((ModesDone And 2 ^ i) <> 0, 1, 0)
		End If
		If i < 5 Then Array(LS0, LS1, LS2, LS3, LS4)(i).State = IIf((SteelLit And 2 ^ i) <> 0, 1, 0)
	Next
	LidV = IIf(Vault.Enabled, 1, 0) : LidG = IIf(Grotto.Enabled, 1, 0)
End Sub

'---------------------------------------------------------------- every frame: flippers, spinners, lids, posts, ramps
Dim LidVA, LidGA
Sub FastTick_Timer()
	Dim dt, i, r, u, seg, f, px, py, pz, rb
	dt = GameTime - LastFrame : LastFrame = GameTime
	If dt < 0 Then dt = 0
	If PlungerHeld Then
		If WebPull >= 0.62 And WebPull <= 0.78 Then f = 0.48 Else f = 0.64
		WebPull = WebPull + Min(dt, 250) / 1000 * f * PullDir
		If WebPull >= 1 Then WebPull = 1 : PullDir = -1
		If WebPull <= 0.16 And PullDir < 0 Then WebPull = 0.16 : PullDir = 1
	End If
	If dt > 100 Then dt = 100
	FlipL_Set 0, LeftFlipper.CurrentAngle - LeftFlipper.StartAngle
	FlipR_Set 0, RightFlipper.CurrentAngle - RightFlipper.StartAngle
	SpinL_RotX SpinnerL.CurrentAngle
	SpinR_RotX SpinnerR.CurrentAngle
	CrownA = CrownA + dt * 0.03 : If CrownA > 360 Then CrownA = CrownA - 360
	Crown_Set 0, CrownA
	PortAng = PortAng + dt * IIf(LPortalA.State = 2, 0.36, 0.08) : If PortAng > 360 Then PortAng = PortAng - 360
	PortA_Set 0, PortAng : PortO_Set 0, 360 - PortAng
	FluxA = FluxA + dt * IIf(HoldT(3) > 0, 0.6, 0.12) : If FluxA > 360 Then FluxA = FluxA - 360
	Flux_Set 0, FluxA
	' trap door lids swing open (web: rotation.x to -1.35 rad)
	LidVA = LidVA + (LidV * -77 - LidVA) * 0.18 : VaultLid_RotX LidVA
	LidGA = LidGA + (LidG * -77 - LidGA) * 0.18 : GrottoLid_RotX LidGA
	' side lane save posts retract, pop-up targets sink
	For i = 0 To 1
		PostAnim(i) = PostAnim(i) + (IIf(PostUp(i), 0, -40) - PostAnim(i)) * 0.2
	Next
	PostL_Set PostAnim(0), 0 : PostR_Set PostAnim(1), 0
	For i = 0 To 3
		Select Case i
			Case 0 : Pop0_Set PopAnim(i) * -60, 0
			Case 1 : Pop1_Set PopAnim(i) * -60, 0
			Case 2 : Pop2_Set PopAnim(i) * -60, 0
			Case 3 : Pop3_Set PopAnim(i) * -60, 0
		End Select
	Next
	' ramp riders: a chrome ball follows the wrap-around habitrail, the real ball comes out at the exit
	For i = 0 To 2
		If True Then
			If RideRamp(i) >= 0 Then
				r = RideRamp(i)
				RideU(i) = RideU(i) + RideT(i) * dt / 10
				If RideU(i) >= RampLen(r) Then
					RideRamp(i) = -1
					Array(RampBall0, RampBall1, RampBall2)(i).Visible = False
					RampExit r
				Else
					seg = 0
					Do While seg < 6 And RampCL(r)(seg + 1) < RideU(i)
						seg = seg + 1
					Loop
					f = (RideU(i) - RampCL(r)(seg)) / (RampCL(r)(seg + 1) - RampCL(r)(seg))
					px = RampPX(r)(seg) + (RampPX(r)(seg + 1) - RampPX(r)(seg)) * f
					py = RampPY(r)(seg) + (RampPY(r)(seg + 1) - RampPY(r)(seg)) * f
					u = RideU(i) / RampLen(r)
					pz = 25 + 9 + Sin((u ^ 0.72) * 3.14159) * RampPeak(r)
					Set rb = Array(RampBall0, RampBall1, RampBall2)(i)
					rb.X = px : rb.Y = py : rb.Z = pz : rb.Visible = True
				End If
			End If
		End If
	Next
End Sub

'---------------------------------------------------------------- 100 ms
Sub Tick_Timer()
	Dim i
	T100 = T100 + 1
	If MsgT > 0 Then
		MsgT = MsgT - 1
		If MsgT = 0 Then LedSet 4, 6, "", "w" : LedSet 4, 7, "", "w"
	End If
	If Not GameOn Then
		AttractT = AttractT + 1
		If AttractT Mod 10 = 0 Then AttractLeds
		LedScrollTick
		' attract light show
		If AttractT Mod 5 = 0 Then
			For i = 0 To 5 : Array(LM0, LM1, LM2, LM3, LM4, LM5)(i).State = IIf((AttractT \ 5 + i) Mod 6 < 2, 1, 0) : Next
		End If
		Exit Sub
	End If
	' holds (mouth, vault, grotto, flux)
	For i = 0 To 3
		If HoldT(i) > 0 Then
			HoldT(i) = HoldT(i) - 1
			If HoldT(i) = 0 Then ReleaseHold i
		End If
	Next
	If CloseMouthLater > 0 Then
		CloseMouthLater = CloseMouthLater - 1
		If CloseMouthLater = 0 And LiveBalls() < 2 And Not EbLit Then CloseMouth
	End If
	If VideoOn Then
		VideoStep
		UpdateDisplay
		Exit Sub
	End If
	If ShopOn Then
		ShopT = ShopT - 1
		If ShopT <= 0 Then CloseShop
		Exit Sub
	End If
	If BallEndT > 0 Then
		BallEndT = BallEndT - 1
		If BallEndT = 0 Then AfterBallEnd
	End If
	' pending multiball balls (2 s build-up, then one every 0.4 s; every second one from a portal)
	If PendingQ > 0 Then
		PendingT = PendingT - 1
		If PendingT <= 0 Then
			If PendingQ Mod 2 = 0 Then
				AutoLaunch
			Else
				PortalA.CreateBall : PortalA.Kick 116, 760 * K : BIP = BIP + 1
			End If
			PendingQ = PendingQ - 1 : PendingT = 4
		End If
	End If
	' timers
	If SaverT > 0 Then SaverT = SaverT - 1
	If SkillT > 0 Then
		SkillT = SkillT - 1
		If SkillT = 0 Then EvoLights
	End If
	If ComboT > 0 Then
		ComboT = ComboT - 1
		If ComboT = 0 Then ComboChain = 0
	End If
	If RampComboT > 0 Then
		RampComboT = RampComboT - 1
		If RampComboT = 0 Then RampsInCombo = 0 : LastRamp = -1
	End If
	If ShotMultT > 0 Then
		ShotMultT = ShotMultT - 1
		If ShotMultT = 0 Then ShotMult = 1
	End If
	If TwinT > 0 Then
		TwinT = TwinT - 1
		If TwinT = 0 Then LastSpin = -1
	End If
	If PhysModT > 0 Then
		PhysModT = PhysModT - 1
		If PhysModT = 0 Then PhysMod = 0
	End If
	If MisIdx >= 0 Then
		MisT = MisT - 1
		If MisT <= 0 Then ShowMsg "MISSION TIMED OUT", MisTitle(MisIdx), "y", 20 : MisIdx = -1
	End If
	If MouthT > 0 And HoldT(0) = 0 Then
		MouthT = MouthT - 1
		If MouthT = 0 Then CloseMouth
	End If
	If EbT > 0 Then
		EbT = EbT - 1
		If EbT = 0 Then EbLit = False : EbStreak = 0
	End If
	If VaultT > 0 Then
		VaultT = VaultT - 1
		If VaultT = 0 And Not VaultOpen Then Vault.Enabled = False
	End If
	If GrottoT > 0 Then
		GrottoT = GrottoT - 1
		If GrottoT = 0 Then Grotto.Enabled = False
	End If
	If PortalCool > 0 Then
		PortalCool = PortalCool - 1
		If PortalCool = 0 Then PortalLights
	End If
	If FluxCool > 0 Then
		FluxCool = FluxCool - 1
		If FluxCool = 0 Then FluxTrap.Enabled = True
	End If
	If PopRespawnT > 0 Then
		PopRespawnT = PopRespawnT - 1
		If PopRespawnT = 0 Then
			For i = 0 To 3 : PopHits(i) = 0 : SetPop i, True : Next
			PopMomentum = 0
		End If
	End If
	If ResetDropsT > 0 Then
		ResetDropsT = ResetDropsT - 1
		If ResetDropsT = 0 Then
			For i = 0 To 4 : SetDrop i, False : Next
		End If
	End If
	If StormT > 0 Then StormT = StormT - 1
	If SourceT > 0 Then
		SourceT = SourceT - 1
		If SourceT = 0 Then ShowMsg "PRISMATIC SOURCE COMPLETE", "", "m", 20
	End If
	If WizT > 0 Then
		WizT = WizT - 1
		If WizT = 0 Then EndWizard
	End If
	If TiltT > 0 Then
		TiltT = TiltT - 1
		If TiltT = 0 And Not Tilted Then TiltWarn = 0
	End If
	' the plunger meter: the centre label shows the pull, gold in the precision sweet spot
	If PlungerHeld Then LedSet 2, 0, String(Int(WebPull * 6 + 0.5), "|"), IIf(WebPull >= 0.62 And WebPull <= 0.78, "y", "c")
	LedScrollTick
	If T100 Mod 3 = 0 Then
		UpdateDisplay
		UpdateLights
	End If
End Sub

