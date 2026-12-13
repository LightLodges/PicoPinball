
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
		If b.X > 1200 And b.Y > 1900 And Abs(b.VelY) < 1 And AP_Plunge = 0 Then AP_Plunge = 1
		' near the lower flippers and moving down
		If b.Y > 1700 And b.Y < 1880 And b.VelY > 1.5 Then
			If b.X < 742 Then fl = True
			If b.X >= 742 And b.X < 1200 Then fr = True
		End If
		' near the upper flippers
		If b.Y > 1180 And b.Y < 1320 And b.X > 360 And b.X < 540 And b.VelY > 0 Then fl = True
		If b.Y > 1200 And b.Y < 1330 And b.X > 990 And b.X < 1140 And b.VelY > 0 Then fr = True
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
		Debug.Print "AUTOTEST t=" & (AP_T / 10) & "s score=" & Score & " ball=" & BallNum & " bip=" & BIP & " seals=" & Seals & " ramps=" & RampCount & " locks=" & Locks & " mb=" & Multiball & " balls:" & s2
	End If
End Sub
