
'===================== TEST ONLY: autoplay harness (not shipped) =====================
Dim AP_T, AP_Plunge, AP_Hold
AP_T = 0 : AP_Plunge = 0 : AP_Hold = 11
Sub APTick_Timer()
	AP_T = AP_T + 1
	If AP_T > 20 And Not GameOn And AP_T Mod 30 = 0 Then
		Debug.Print "AUTOTEST start game"
		StartGame 2
	End If
	If ShopOn And AP_T Mod 7 = 0 Then
		Debug.Print "AUTOTEST shop credits=" & Credits & " sel=" & ShopSel
		If Credits >= UpgCost(ShopSel) And Upg(ShopSel) < UpgMax(ShopSel) Then FlipperKey 1, True Else CloseShop
	End If
	Dim b, bl, fl, fr
	fl = False : fr = False
	bl = GetBalls
	For Each b In bl
		' plunger lane: ball resting at the plunger (x > 484 px, y > 800 px)
		If b.X > 1010 And b.Y > 1600 And Abs(b.VelY) < 1 And AP_Plunge = 0 Then AP_Plunge = 1
		' near the flippers (y 792 px) and moving down
		If b.Y > 1560 And b.Y < 1740 And b.VelY > 1.2 Then
			If b.X < 520 Then fl = True
			If b.X >= 520 And b.X < 1000 Then fr = True
		End If
	Next
	If Not Tilted And Not VideoOn Then
		If fl Then LeftFlipper.RotateToEnd Else LeftFlipper.RotateToStart
		If fr Then RightFlipper.RotateToEnd Else RightFlipper.RotateToStart
	End If
	If VideoOn Then
		KeyL = (AP_T Mod 20) < 10 : KeyR = Not KeyL
	End If
	If AP_Plunge > 0 Then
		AP_Plunge = AP_Plunge + 1
		If AP_Plunge = 2 Then Table1_KeyDown PlungerKey
		If AP_Plunge = 2 + AP_Hold Then
			Debug.Print "AUTOTEST plunge pull=" & Round(WebPull, 2) & " lane=" & SkillLane
			Table1_KeyUp PlungerKey
			AP_Hold = 6 + ((AP_Hold + 3) Mod 12)
		End If
		If AP_Plunge > 2 + AP_Hold + 12 Then AP_Plunge = 0
	End If
	If AP_T Mod 50 = 0 Then
		Dim s2 : s2 = ""
		For Each b In bl : s2 = s2 & " (" & Int(b.X / 2.0833) & "," & Int(b.Y / 2.0833) & " v" & Int(b.VelX) & "," & Int(b.VelY) & ")" : Next
		Debug.Print "AUTOTEST t=" & (AP_T / 10) & "s P" & (AP + 1) & " score=" & Score & " ball=" & BallNum & " bip=" & BIP & " live=" & LiveBalls() & " mode=" & Mode & " locks=" & Locks & " vr=" & VaultRamps & " ramps=" & RampHits & " portal=" & Int(PortalCharge) & " src=" & Int(SourceCharge) & " mult=" & Mult & " cr=" & Credits & " mb=" & MbMode & " mis=" & MisIdx & " clues=" & Clues & " eggs=" & Eggs & " balls:" & s2
	End If
End Sub
