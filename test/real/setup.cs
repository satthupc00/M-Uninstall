using System;using System.IO;using System.Threading;using Microsoft.Win32;
class P{static void Main(){string l=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),r=Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);Thread.Sleep(3000);
string d=l+"\\Programs\\MU Track App";Directory.CreateDirectory(d);File.Copy(Environment.SystemDirectory+"\\where.exe",d+"\\app.exe",true);
string k="Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\MUTrackApp";
File.WriteAllText(d+"\\uninstall.cmd","@echo off\r\ndel \"%~dp0app.exe\"\r\nreg delete HKCU\\"+k+" /f");
Directory.CreateDirectory(r+"\\QK Zvault\\a\\b");File.WriteAllText(r+"\\QK Zvault\\a\\b\\t.txt","x");Registry.CurrentUser.CreateSubKey("Software\\QK Zengine\\S").SetValue("v","1");
var u=Registry.CurrentUser.CreateSubKey(k);u.SetValue("DisplayName","MU Track App");u.SetValue("DisplayVersion","1.0");u.SetValue("Publisher","MU Test Pub");u.SetValue("InstallLocation",d);u.SetValue("UninstallString","\""+d+"\\uninstall.cmd\"");}}
