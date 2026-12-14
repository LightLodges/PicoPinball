
'===================== TEST ONLY: autoplay harness (not shipped) =====================
Dim AP_T, AP_Plunge, AP_LastLog
AP_T = 0 : AP_Plunge = 0 : AP_LastLog = 0
Sub APTick_Timer()
	AP_T = AP_T + 1
	If AP_T = 20 Then
		Debug.Print "AUTOTEST start game"
		StartGame
	End If
	Dim b, bl, fl, fr
	fl = False : fr = False
	bl = GetBalls
	For Each b In bl
		' plunger lane: ball resting at the plunger
		If b.X > 1128 And b.Y > 1532 And Abs(b.VelY) < 1 And AP_Plunge = 0 Then AP_Plunge = 1
		' near the lower flippers and moving down
		If b.Y > 1492 And b.Y < 1632 And b.VelY > 0 Then
			If b.X < 588 Then fl = True
			If b.X >= 588 And b.X < 1118 Then fr = True
		End If
		' near the upper flippers
		If b.Y > 752 And b.Y < 892 And b.X < 448 And b.VelY > 0 Then fl = True
		If b.Y > 652 And b.Y < 812 And b.X > 948 And b.X < 1118 And b.VelY > 0 Then fr = True
	Next
	If fl Then
		LeftFlipper.RotateToEnd : LeftFlipper1.RotateToEnd
	Else
		LeftFlipper.RotateToStart : LeftFlipper1.RotateToStart
	End If
	If fr Then
		RightFlipper.RotateToEnd : RightFlipper1.RotateToEnd
	Else
		RightFlipper.RotateToStart : RightFlipper1.RotateToStart
	End If
	If AP_Plunge > 0 Then
		AP_Plunge = AP_Plunge + 1
		If AP_Plunge = 2 Then Plunger.PullBack
		If AP_Plunge = 14 Then
			Plunger.Fire
			Debug.Print "AUTOTEST plunge"
		End If
		If AP_Plunge > 30 Then AP_Plunge = 0
	End If
	If AP_T Mod 50 = 0 Then
		Dim s2 : s2 = ""
		For Each b In bl : s2 = s2 & " (" & Int(b.X) & "," & Int(b.Y) & " v" & Int(b.VelX) & "," & Int(b.VelY) & ")" : Next
		Debug.Print "AUTOTEST t=" & (AP_T / 10) & "s score=" & Score & " ball=" & BallNum & " bip=" & BIP & " rides=" & RideCount & " balls:" & s2
	End If
End Sub
