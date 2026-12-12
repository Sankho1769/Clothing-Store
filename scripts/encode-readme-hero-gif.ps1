param(
    [Parameter(Mandatory = $true)][string]$FrameDirectory,
    [Parameter(Mandatory = $true)][string]$OutputPath,
    [ValidateRange(2, 20)][int]$DelayCentiseconds = 8
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$frames = @(Get-ChildItem -LiteralPath $FrameDirectory -Filter '*.png' -File | Sort-Object Name)
if ($frames.Count -lt 2) {
    throw 'At least two real Playwright frames are required.'
}

$bitmaps = [System.Collections.Generic.List[System.Drawing.Bitmap]]::new()
$animation = $null
try {
    foreach ($frame in $frames) {
        $bitmaps.Add([System.Drawing.Bitmap]::new($frame.FullName))
    }

    $gifCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
        Where-Object { $_.MimeType -eq 'image/gif' } |
        Select-Object -First 1
    if (-not $gifCodec) { throw 'Windows GIF encoder is unavailable.' }

    # Store a 0.8 second delay per frame and loop continuously.
    $delayBytes = [byte[]]::new($frames.Count * 4)
    $loopBytes = [byte[]]@(0, 0)
    for ($i = 0; $i -lt $frames.Count; $i++) {
        [BitConverter]::GetBytes([int]$DelayCentiseconds).CopyTo($delayBytes, $i * 4)
    }
    $delayItem = [System.Runtime.Serialization.FormatterServices]::GetUninitializedObject([System.Drawing.Imaging.PropertyItem])
    $delayItem.Id = 0x5100
    $delayItem.Type = 4
    $delayItem.Len = $delayBytes.Length
    $delayItem.Value = $delayBytes
    $loopItem = [System.Runtime.Serialization.FormatterServices]::GetUninitializedObject([System.Drawing.Imaging.PropertyItem])
    $loopItem.Id = 0x5101
    $loopItem.Type = 3
    $loopItem.Len = 2
    $loopItem.Value = $loopBytes
    $bitmaps[0].SetPropertyItem($delayItem)
    $bitmaps[0].SetPropertyItem($loopItem)

    $animation = $bitmaps[0]
    $saveFlag = [System.Drawing.Imaging.Encoder]::SaveFlag
    $parameters = [System.Drawing.Imaging.EncoderParameters]::new(1)
    $parameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new(
        $saveFlag, [long][System.Drawing.Imaging.EncoderValue]::MultiFrame
    )
    $animation.Save($OutputPath, $gifCodec, $parameters)

    for ($i = 1; $i -lt $bitmaps.Count; $i++) {
        $parameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new(
            $saveFlag, [long][System.Drawing.Imaging.EncoderValue]::FrameDimensionTime
        )
        $animation.SaveAdd($bitmaps[$i], $parameters)
    }

    $parameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new(
        $saveFlag, [long][System.Drawing.Imaging.EncoderValue]::Flush
    )
    $animation.SaveAdd($parameters)
    $parameters.Dispose()

    $verify = [System.Drawing.Image]::FromFile($OutputPath)
    try {
        $actualFrames = $verify.GetFrameCount([System.Drawing.Imaging.FrameDimension]::Time)
        if ($actualFrames -ne $frames.Count) {
            throw 'Encoded GIF frame count did not match the captured hero stages.'
        }
    }
    finally {
        $verify.Dispose()
    }
}
finally {
    foreach ($bitmap in $bitmaps) { $bitmap.Dispose() }
}
