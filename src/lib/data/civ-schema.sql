CREATE TABLE AICityStrategies ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'CheckTriggerTurnCount' integer , 'MinimumNumTurnsExecuted' integer , 'WeightThreshold' integer default 0 , 'NoMinorCivs' boolean default 0 , 'Permanent' boolean default 0 , 'TechPrereq' text default NULL , 'TechObsolete' text default NULL , 'Advisor' text , 'AdvisorCounsel' text , 'AdvisorCounselImportance' integer default 1 , foreign key (TechPrereq) references Technologies(Type), foreign key (TechObsolete) references Technologies(Type));

CREATE TABLE AICityStrategy_Flavors ('AICityStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AICityStrategyType) references AICityStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AICityStrategy_PersonalityFlavorThresholdMods ('AICityStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AICityStrategyType) references AICityStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AIEconomicStrategies ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'NoMinorCivs' boolean default 0 , 'CheckTriggerTurnCount' integer default 0 , 'MinimumNumTurnsExecuted' integer default 0 , 'WeightThreshold' integer default 0 , 'FirstTurnExecuted' integer default 0 , 'TechPrereq' text default NULL , 'TechObsolete' text default NULL , 'Advisor' text , 'AdvisorCounsel' text , 'AdvisorCounselImportance' integer default 1 , foreign key (TechPrereq) references Technologies(Type), foreign key (TechObsolete) references Technologies(Type));

CREATE TABLE AIEconomicStrategy_City_Flavors ('AIEconomicStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AIEconomicStrategyType) references AIEconomicStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AIEconomicStrategy_PersonalityFlavorThresholdMods ('AIEconomicStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AIEconomicStrategyType) references AIEconomicStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AIEconomicStrategy_Player_Flavors ('AIEconomicStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AIEconomicStrategyType) references AIEconomicStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AIGrandStrategies ('ID' integer primary key autoincrement , 'Type' text  not null unique );

CREATE TABLE AIGrandStrategy_FlavorMods ('AIGrandStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AIGrandStrategyType) references AIGrandStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AIGrandStrategy_Flavors ('AIGrandStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AIGrandStrategyType) references AIGrandStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AIGrandStrategy_Yields ('AIGrandStrategyType' text , 'YieldType' text , 'Yield' integer , foreign key (AIGrandStrategyType) references AIGrandStrategies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE AIMilitaryStrategies ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'NoMinorCivs' boolean default 0 , 'OnlyMinorCivs' boolean default 0 , 'UpdateCitySpecializations' boolean default 0 , 'CheckTriggerTurnCount' integer default 0 , 'FirstTurnExecuted' integer default 0 , 'MinimumNumTurnsExecuted' integer default 0 , 'WeightThreshold' integer default 0 , 'TechObsolete' text default NULL , 'TechPrereq' text default NULL , 'Advisor' text , 'AdvisorCounsel' text , 'AdvisorCounselImportance' integer default 1 , foreign key (TechObsolete) references Technologies(Type), foreign key (TechPrereq) references Technologies(Type));

CREATE TABLE AIMilitaryStrategy_City_Flavors ('AIMilitaryStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AIMilitaryStrategyType) references AIMilitaryStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AIMilitaryStrategy_PersonalityFlavorThresholdMods ('AIMilitaryStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AIMilitaryStrategyType) references AIMilitaryStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AIMilitaryStrategy_Player_Flavors ('AIMilitaryStrategyType' text , 'FlavorType' text , 'Flavor' integer , foreign key (AIMilitaryStrategyType) references AIMilitaryStrategies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE AnimationCategories ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'DefaultTo' text , 'BaseID' integer default '-1' );

CREATE TABLE AnimationPath_Entries ('AnimationPathType' text , 'Category' text , 'Operator' text , 'Parameter' float default 0 , foreign key (AnimationPathType) references AnimationPaths(Type));

CREATE TABLE AnimationPaths ('ID' integer primary key autoincrement , 'Type' text , 'MissionPath' boolean default 0 );

CREATE TABLE ApplicationInfo( "Version" TEXT NOT NULL );

CREATE TABLE ArtDefine_LandmarkTypes( "Type" TEXT NOT NULL,
									  "LandmarkType" TEXT NOT NULL,
									  "FriendlyName" TEXT);

CREATE TABLE ArtDefine_Landmarks(	"Era" TEXT DEFAULT "Any",
									"State" TEXT DEFAULT "Any",
									"Scale" FLOAT DEFAULT 1,
									"ImprovementType" TEXT NOT NULL,
									"LayoutHandler" TEXT NOT NULL,
									"ResourceType" TEXT NOT NULL,
									"Model" TEXT,
									"TerrainContour" INTEGER DEFAULT 0,
									"Tech" TEXT,
									FOREIGN KEY("ImprovementType") REFERENCES ArtDefine_LandmarkTypes("Type"),
									FOREIGN KEY("ResourceType") REFERENCES ArtDefine_LandmarkTypes("Type"),
									FOREIGN KEY("LayoutHandler") REFERENCES ArtDefine_LandmarkTypes("Type"));

CREATE TABLE ArtDefine_StrategicView("StrategicViewType" TEXT,
									 "TileType" TEXT NOT NULL,
									 "Asset" TEXT NOT NULL,
									 PRIMARY KEY("StrategicViewType", "TileType"));

CREATE TABLE ArtDefine_UnitInfoMemberInfos(	"UnitInfoType" TEXT,
											"UnitMemberInfoType" TEXT,
											"NumMembers" INT,
											FOREIGN KEY("UnitInfoType") REFERENCES ArtDefine_UnitInfos("Type")
											FOREIGN KEY("UnitMemberInfoType") REFERENCES ArtDefine_UnitMemberInfos("Type"));

CREATE TABLE ArtDefine_UnitInfos(	"Type" TEXT NOT NULL PRIMARY KEY,
									"DamageStates" INT,
									"Formation" TEXT,
									"UnitFlagAtlas" TEXT,
									"UnitFlagIconOffset" INT,
									"IconAtlas" TEXT,
									"PortraitIndex" INT
									);

CREATE TABLE ArtDefine_UnitMemberCombatWeapons(	"UnitMemberType" TEXT NOT NULL,
												"Index" INTEGER NOT NULL,
												"SubIndex" INTEGER NOT NULL,
												"ID" TEXT,
												"VisKillStrengthMin" FLOAT,
												"VisKillStrengthMax" FLOAT,
												"ProjectileSpeed" FLOAT,
												"ProjectileTurnRateMin" FLOAT,
												"ProjectileTurnRateMax" FLOAT,
												"HitEffect" TEXT,
												"HitEffectScale" FLOAT,
												"HitRadius" FLOAT,
												"ProjectileChildEffectScale" FLOAT,
												"AreaDamageDelay" FLOAT,
												"ContinuousFire" INTEGER,
												"WaitForEffectCompletion" INTEGER,
												"TargetGround" INTEGER,
												"IsDropped" INTEGER,
												"WeaponTypeTag" TEXT,
												"WeaponTypeSoundOverrideTag" TEXT,
												"MissTargetSlopRadius" FLOAT,
												PRIMARY KEY("UnitMemberType", "Index" ASC, "SubIndex" ASC));

CREATE TABLE ArtDefine_UnitMemberCombats(
										"UnitMemberType" TEXT NOT NULL PRIMARY KEY,
										"EnableActions" TEXT,
										"DisableActions" TEXT,
										"MoveRadius" FLOAT,
										"ShortMoveRadius" FLOAT,
										"ChargeRadius" FLOAT,
										"AttackRadius" FLOAT,
										"RangedAttackRadius" FLOAT,
										"MoveRate" FLOAT,
										"ShortMoveRate" FLOAT,
										"TurnRateMin" FLOAT,
										"TurnRateMax" FLOAT,
										"TurnFacingRateMin" FLOAT,
										"TurnFacingRateMax" FLOAT,
										"RollRateMin" FLOAT,
										"RollRateMax" FLOAT,
										"PitchRateMin" FLOAT,
										"PitchRateMax" FLOAT,
										"LOSRadiusScale" FLOAT,
										"TargetRadius" FLOAT,
										"TargetHeight" FLOAT,
										"HasShortRangedAttack" INTEGER,
										"HasLongRangedAttack" INTEGER,
										"HasLeftRightAttack" INTEGER,
										"HasStationaryMelee" INTEGER,
										"HasStationaryRangedAttack" INTEGER,
										"HasRefaceAfterCombat" INTEGER,
										"ReformBeforeCombat" INTEGER,
										"HasIndependentWeaponFacing" INTEGER,
										"HasOpponentTracking" INTEGER,
										"HasCollisionAttack" INTEGER,
										"AttackAltitude" FLOAT,
										"AltitudeDecelerationDistance" FLOAT,
										"OnlyTurnInMovementActions" INTEGER,
										"RushAttackFormation" TEXT,
										"LastToDie" INTEGER,
										FOREIGN KEY("UnitMemberType") REFERENCES ArtDefine_UnitMemberInfos("Type"));

CREATE TABLE ArtDefine_UnitMemberInfos(	"Type" TEXT NOT NULL PRIMARY KEY,
										"Scale" FLOAT,
										"ZOffset" FLOAT,
										"Domain" TEXT,
										"Model" TEXT NOT NULL,
										"MaterialTypeTag" TEXT,
										"MaterialTypeSoundOverrideTag" TEXT);

CREATE TABLE ArtStyleTypes ('ID' integer primary key autoincrement , 'Type' text  not null unique );

CREATE TABLE Attitudes ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE Audio_2DSounds('ScriptID' TEXT PRIMARY KEY,
							'SoundID' TEXT NOT NULL,
							'SoundType' TEXT DEFAULT 'GAME_SFX',
							'MaxVolume' INTEGER DEFAULT 100,
							'MinVolume' INTEGER DEFAULT 100,
							'Looping' INTEGER DEFAULT 0,
							'DryLevel' REAL DEFAULT 1.0,
							'WetLevel' REAL DEFAULT 0.0,
							'StartFromRandomPosition' INTEGER DEFAULT 0,
							'DontPlayMoreThan' INTEGER DEFAULT -1,
							'OnlyTriggerOnUnitRuns' INTEGER DEFAULT 0,
							'PercentChanceOfPlaying' INTEGER DEFAULT 100,
							'DontPlay' INTEGER DEFAULT 0,
							'DontTriggerDuplicates' INTEGER DEFAULT 0,
							'DontTriggerDuplicatesOnUnits' INTEGER DEFAULT 0,
							'MinTimeMustNotPlayAgain' INTEGER DEFAULT 0,
							'MaxTimeMustNotPlayAgain' INTEGER DEFAULT 0,
							'IsMusic' INTEGER DEFAULT 0,
							'MinTimeDelay' INTEGER DEFAULT 0,
							'MaxTimeDelay' INTEGER DEFAULT 0,
							'TaperSoundtrackVolume' REAL DEFAULT -1.0,
							'PitchChangeDown' INTEGER DEFAULT 0,
							'PitchChangeUp' INTEGER DEFAULT 0,
							'Priority' INTEGER DEFAULT 1,
							'MinRightPan' INTEGER DEFAULT 0,
							'MaxRightPan' INTEGER DEFAULT 0,
							'MinLeftPan' INTEGER DEFAULT 0,
							'MaxLeftPan' INTEGER DEFAULT 0,
							FOREIGN KEY('SoundType') REFERENCES Audio_SoundTypes('SoundType'));

CREATE TABLE Audio_3DSounds('ScriptID' TEXT PRIMARY KEY,
							'SoundID' TEXT NOT NULL,
							'SoundType' TEXT DEFAULT 'GAME_SFX',
							'MaxVolume' INTEGER DEFAULT 100,
							'MinVolume' INTEGER DEFAULT 100,
							'Looping' INTEGER DEFAULT 0,
							'DryLevel' REAL DEFAULT 1.0,
							'WetLevel' REAL DEFAULT 0.0,
							'StartFromRandomPosition' INTEGER DEFAULT 0,
							'DontPlayMoreThan' INTEGER DEFAULT -1,
							'OnlyTriggerOnUnitRuns' INTEGER DEFAULT 0,
							'PercentChanceOfPlaying' INTEGER DEFAULT 100,
							'DontPlay' INTEGER DEFAULT 0,
							'DontTriggerDuplicates' INTEGER DEFAULT 0,
							'DontTriggerDuplicatesOnUnits' INTEGER DEFAULT 0,
							'MinTimeMustNotPlayAgain' INTEGER DEFAULT 0,
							'MaxTimeMustNotPlayAgain' INTEGER DEFAULT 0,
							'IsMusic' INTEGER DEFAULT 0,
							'MinTimeDelay' INTEGER DEFAULT 0,
							'MaxTimeDelay' INTEGER DEFAULT 0,
							'TaperSoundtrackVolume' REAL DEFAULT -1.0,
							'PitchChangeDown' INTEGER DEFAULT 0,
							'PitchChangeUp' INTEGER DEFAULT 0,
							'Priority' INTEGER DEFAULT 1,
							'StartPosition' TEXT DEFAULT 'None',
							'EndPosition' TEXT DEFAULT 'None',
							'Channel' TEXT DEFAULT 'None',
							'MinVelocity' INTEGER DEFAULT 0,
							'MaxVelocity' INTEGER DEFAULT 0,
							'DistanceFromListener' REAL DEFAULT 1.0,
							'MinDistance' REAL DEFAULT 64.0,
							'CutoffDistance' REAL DEFAULT 256.0,
							FOREIGN KEY('SoundType') REFERENCES Audio_SoundTypes('SoundType'),
							FOREIGN KEY('Channel') REFERENCES Audio_SpeakerChannels('SpeakerChannel'));

CREATE TABLE Audio_ScriptTypes('ScriptType' TEXT PRIMARY KEY, 'Value' INTEGER NOT NULL);

CREATE TABLE Audio_SoundLoadTypes('SoundLoadType' TEXT PRIMARY KEY, 'Value' INTEGER NOT NULL);

CREATE TABLE Audio_SoundScapeElementScripts('SoundScapeScriptID' TEXT NOT NULL,
											'SoundScapeIndex' INTEGER NOT NULL,
											'ScriptIndex' INTEGER NOT NULL,
											'ScriptID' TEXT NOT NULL,
											PRIMARY KEY('SoundScapeScriptID', 'SoundScapeIndex', 'ScriptIndex'));

CREATE TABLE Audio_SoundScapeElements('ScriptID' TEXT NOT NULL,
									  'SoundScapeIndex' INTEGER NOT NULL,
									  'ScriptType' TEXT NOT NULL,
									  'MinTimeMustNotPlayAgain' INTEGER DEFAULT 0,
									  'MaxTimeMustNotPlayAgain' INTEGER DEFAULT 0,
									  'IsSoundBed' INTEGER,
									  PRIMARY KEY('ScriptID', 'SoundScapeIndex'),
									  FOREIGN KEY('ScriptType') REFERENCES Audio_ScriptTypes('ScriptType'));

CREATE TABLE Audio_SoundScapes('ScriptID' TEXT PRIMARY KEY,
							   'MinVolume' INTEGER DEFAULT 100,
							   'MaxVolume' INTEGER DEFAULT 100,
							   'MinGridDistance' REAL DEFAULT 0.0,
							   'MaxGridDistance' REAL DEFAULT 0.0,
							   'Priority' REAL DEFAULT 1.0);

CREATE TABLE Audio_SoundTypes('SoundType' TEXT PRIMARY KEY);

CREATE TABLE Audio_Sounds('SoundID' TEXT PRIMARY KEY,
						  'FileName' TEXT NOT NULL,
						  'LoadType' TEXT DEFAULT 'DynamicResident',
						  'OnlyLoadOneVariationEachTime' INTEGER DEFAULT 0,
						  'DontCache' INTEGER DEFAULT 0,
						  FOREIGN KEY('LoadType') REFERENCES Audio_SoundLoadTypes('SoundLoadType'));

CREATE TABLE Audio_SpeakerChannels('SpeakerChannel' TEXT PRIMARY KEY, 'Value' INTEGER NOT NULL);

CREATE TABLE Automates ('ID' integer primary key autoincrement , 'Type' text , 'Description' text , 'Help' text , 'DisabledHelp' text , 'HotKey' text , 'HotKeyAlt' text , 'HotKeyPriority' integer default 0 , 'HotKeyPriorityAlt' integer default 0 , 'OrderPriority' integer default 0 , 'AltDown' boolean default 0 , 'AltDownAlt' boolean default 0 , 'ShiftDown' boolean default 0 , 'ShiftDownAlt' boolean default 0 , 'CtrlDown' boolean default 0 , 'CtrlDownAlt' boolean default 0 , 'Visible' boolean default 0 , 'ConfirmCommand' boolean default 0 , 'Automate' text , 'Command' text , 'IconIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Belief_BuildingClassFaithPurchase ('BeliefType' text , 'BuildingClassType' text , foreign key (BeliefType) references Beliefs(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Belief_BuildingClassHappiness ('BeliefType' text , 'BuildingClassType' text , 'Happiness' integer , foreign key (BeliefType) references Beliefs(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Belief_BuildingClassTourism ('BeliefType' text , 'BuildingClassType' text , 'Tourism' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Belief_BuildingClassYieldChanges ('BeliefType' text , 'BuildingClassType' text , 'YieldType' integer , 'YieldChange' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (BuildingClassType) references BuildingClasses(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_CityYieldChanges ('BeliefType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_EraFaithUnitPurchase ('BeliefType' text , 'EraType' text , foreign key (BeliefType) references Beliefs(Type), foreign key (EraType) references Eras(Type));

CREATE TABLE Belief_FeatureYieldChanges ('BeliefType' text , 'FeatureType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (FeatureType) references Features(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_HolyCityYieldChanges ('BeliefType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_ImprovementYieldChanges ('BeliefType' text , 'ImprovementType' text , 'YieldType' text , 'Yield' integer , foreign key (BeliefType) references Beliefs(Type), foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_MaxYieldModifierPerFollower ('BeliefType' text , 'YieldType' integer , 'Max' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_ResourceHappiness ('BeliefType' text , 'ResourceType' text , 'HappinessChange' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Belief_ResourceQuantityModifiers ('BeliefType' text , 'ResourceType' text , 'ResourceQuantityModifier' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Belief_ResourceYieldChanges ('BeliefType' text , 'ResourceType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (ResourceType) references Resources(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_TerrainYieldChanges ('BeliefType' text , 'TerrainType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (TerrainType) references Terrains(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_YieldChangeAnySpecialist ('BeliefType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_YieldChangeNaturalWonder ('BeliefType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_YieldChangePerForeignCity ('BeliefType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_YieldChangePerXForeignFollowers ('BeliefType' text , 'YieldType' integer , 'ForeignFollowers' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_YieldChangeTradeRoute ('BeliefType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_YieldChangeWorldWonder ('BeliefType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Belief_YieldModifierNaturalWonder ('BeliefType' text , 'YieldType' integer , 'Yield' integer default 0 , foreign key (BeliefType) references Beliefs(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Beliefs ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'ShortDescription' text , 'Pantheon' boolean default 0 , 'Founder' boolean default 0 , 'Follower' boolean default 0 , 'Enhancer' boolean default 0 , 'Reformation' boolean default 0 , 'RequiresPeace' boolean default 0 , 'ConvertsBarbarians' boolean default 0 , 'FaithPurchaseAllGreatPeople' boolean default 0 , 'MinPopulation' integer default 0 , 'MinFollowers' integer default 0 , 'MaxDistance' integer default 0 , 'CityGrowthModifier' integer default 0 , 'FaithFromKills' integer default 0 , 'FaithFromDyingUnits' integer default 0 , 'RiverHappiness' integer default 0 , 'HappinessPerCity' integer default 0 , 'HappinessPerFollowingCity' float default 0.0 , 'HappinessPerXPeacefulForeignFollowers' integer default 0 , 'PlotCultureCostModifier' integer default 0 , 'CityRangeStrikeModifier' integer default 0 , 'CombatModifierEnemyCities' integer default 0 , 'CombatModifierFriendlyCities' integer default 0 , 'FriendlyHealChange' integer default 0 , 'CityStateFriendshipModifier' integer default 0 , 'LandBarbarianConversionPercent' integer default 0 , 'WonderProductionModifier' integer default 0 , 'PlayerHappiness' integer default 0 , 'PlayerCultureModifier' integer default 0 , 'GoldPerFollowingCity' integer default 0 , 'GoldPerXFollowers' integer default 0 , 'GoldPerFirstCityConversion' integer default 0 , 'SciencePerOtherReligionFollower' integer default 0 , 'SpreadDistanceModifier' integer default 0 , 'SpreadStrengthModifier' integer default 0 , 'ProphetStrengthModifier' integer default 0 , 'ProphetCostModifier' integer default 0 , 'MissionaryStrengthModifier' integer default 0 , 'MissionaryCostModifier' integer default 0 , 'FriendlyCityStateSpreadModifier' integer default 0 , 'GreatPersonExpendedFaith' integer default 0 , 'CityStateMinimumInfluence' integer default 0 , 'CityStateInfluenceModifier' integer default 0 , 'OtherReligionPressureErosion' integer default 0 , 'SpyPressure' integer default 0 , 'InquisitorPressureRetention' integer default 0 , 'FaithBuildingTourism' integer default 0 , 'ObsoleteEra' text default NULL , 'ResourceRevealed' text default NULL , 'SpreadModifierDoublingTech' text default NULL , foreign key (ObsoleteEra) references Eras(Type), foreign key (ResourceRevealed) references Resources(Type), foreign key (SpreadModifierDoublingTech) references Technologies(Type));

CREATE TABLE BuildFeatures ('BuildType' text , 'FeatureType' text , 'PrereqTech' text , 'Time' integer , 'Production' integer default 0 , 'Cost' integer default 0 , 'Remove' boolean default 0 , foreign key (BuildType) references Builds(Type));

CREATE TABLE Build_TechTimeChanges ('BuildType' text , 'TechType' text , 'TimeChange' integer default 0 , foreign key (BuildType) references Builds(Type));

CREATE TABLE BuildingClass_VictoryThresholds ('BuildingClassType' text , 'VictoryType' text , 'Threshold' integer , foreign key (BuildingClassType) references BuildingClasses(Type), foreign key (VictoryType) references Victories(Type));

CREATE TABLE BuildingClasses ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'DefaultBuilding' text , 'MaxGlobalInstances' integer default '-1' , 'MaxTeamInstances' integer default '-1' , 'MaxPlayerInstances' integer default '-1' , 'ExtraPlayerInstances' integer default 0 , 'NoLimit' boolean default 0 , 'Monument' boolean default 0 );

CREATE TABLE Building_AreaYieldModifiers ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_BuildingClassHappiness ('BuildingType' text , 'BuildingClassType' text , 'Happiness' integer , foreign key (BuildingType) references Buildings(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Building_BuildingClassYieldChanges ('BuildingType' text , 'BuildingClassType' text , 'YieldType' integer , 'YieldChange' integer default 0 , foreign key (BuildingType) references Buildings(Type), foreign key (BuildingClassType) references BuildingClasses(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_ClassesNeededInCity ('BuildingType' text , 'BuildingClassType' text , foreign key (BuildingType) references Buildings(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Building_DomainFreeExperiencePerGreatWork ('BuildingType' text , 'DomainType' text , 'Experience' integer , foreign key (BuildingType) references Buildings(Type), foreign key (DomainType) references Domains(Type));

CREATE TABLE Building_DomainFreeExperiences ('BuildingType' text , 'DomainType' text , 'Experience' integer , foreign key (BuildingType) references Buildings(Type), foreign key (DomainType) references Domains(Type));

CREATE TABLE Building_DomainProductionModifiers ('BuildingType' text , 'DomainType' text , 'Modifier' integer , foreign key (BuildingType) references Buildings(Type), foreign key (DomainType) references Domains(Type));

CREATE TABLE Building_FeatureYieldChanges ('BuildingType' text , 'FeatureType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (FeatureType) references Features(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_Flavors ('BuildingType' text , 'FlavorType' text , 'Flavor' integer , foreign key (BuildingType) references Buildings(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Building_FreeSpecialistCounts ('BuildingType' text , 'SpecialistType' text , 'Count' integer , foreign key (BuildingType) references Buildings(Type), foreign key (SpecialistType) references Specialists(Type));

CREATE TABLE Building_FreeUnits ('BuildingType' text , 'UnitType' text , 'NumUnits' integer , foreign key (BuildingType) references Buildings(Type), foreign key (UnitType) references Units(Type));

CREATE TABLE Building_GlobalYieldModifiers ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_HurryModifiers ('BuildingType' text , 'HurryType' text , 'HurryCostModifier' integer , foreign key (BuildingType) references Buildings(Type), foreign key (HurryType) references HurryInfos(Type));

CREATE TABLE Building_LakePlotYieldChanges ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_LocalResourceAnds ('BuildingType' text , 'ResourceType' text , foreign key (BuildingType) references Buildings(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Building_LocalResourceOrs ('BuildingType' text , 'ResourceType' text , foreign key (BuildingType) references Buildings(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Building_LockedBuildingClasses ('BuildingType' text , 'BuildingClassType' text , foreign key (BuildingType) references Buildings(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Building_PrereqBuildingClasses ('BuildingType' text , 'BuildingClassType' text , 'NumBuildingNeeded' integer , foreign key (BuildingType) references Buildings(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Building_ResourceCultureChanges ('BuildingType' text , 'ResourceType' text , 'CultureChange' integer , foreign key (BuildingType) references Buildings(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Building_ResourceFaithChanges ('BuildingType' text , 'ResourceType' text , 'FaithChange' integer , foreign key (BuildingType) references Buildings(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Building_ResourceQuantity ('BuildingType' text , 'ResourceType' text , 'Quantity' integer , foreign key (BuildingType) references Buildings(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Building_ResourceQuantityRequirements ('BuildingType' text , 'ResourceType' text , 'Cost' integer , foreign key (BuildingType) references Buildings(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Building_ResourceYieldChanges ('BuildingType' text , 'ResourceType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (ResourceType) references Resources(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_ResourceYieldModifiers ('BuildingType' text , 'ResourceType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (ResourceType) references Resources(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_RiverPlotYieldChanges ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_SeaPlotYieldChanges ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_SeaResourceYieldChanges ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_SpecialistYieldChanges ('BuildingType' text , 'SpecialistType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (SpecialistType) references Specialists(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_TechAndPrereqs ('BuildingType' text , 'TechType' text , foreign key (BuildingType) references Buildings(Type), foreign key (TechType) references Technologies(Type));

CREATE TABLE Building_TechEnhancedYieldChanges ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_TerrainYieldChanges ('BuildingType' text , 'TerrainType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (TerrainType) references Terrains(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_ThemingBonuses ('BuildingType' text , 'Description' text , 'Bonus' integer , 'SameEra' bool , 'UniqueEras' bool , 'MustBeArt' bool , 'MustBeArtifact' bool , 'MustBeEqualArtArtifact' bool , 'RequiresOwner' bool , 'RequiresAnyButOwner' bool , 'RequiresSamePlayer' bool , 'RequiresUniquePlayers' bool , 'AIPriority' int , foreign key (BuildingType) references Buildings(Type));

CREATE TABLE Building_UnitCombatFreeExperiences ('BuildingType' text , 'UnitCombatType' text , 'Experience' integer , foreign key (BuildingType) references Buildings(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type));

CREATE TABLE Building_UnitCombatProductionModifiers ('BuildingType' text , 'UnitCombatType' text , 'Modifier' integer , foreign key (BuildingType) references Buildings(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type));

CREATE TABLE Building_YieldChanges ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_YieldChangesPerPop ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_YieldChangesPerReligion ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Building_YieldModifiers ('BuildingType' text , 'YieldType' text , 'Yield' integer , foreign key (BuildingType) references Buildings(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Buildings ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'Strategy' text , 'Help' text , 'ThemingBonusHelp' text , 'Quote' text , 'GoldMaintenance' integer default 0 , 'MutuallyExclusiveGroup' integer default '-1' , 'TeamShare' boolean default 0 , 'Water' boolean default 0 , 'River' boolean default 0 , 'FreshWater' boolean default 0 , 'Mountain' boolean default 0 , 'NearbyMountainRequired' boolean default 0 , 'Hill' boolean default 0 , 'Flat' boolean default 0 , 'FoundsReligion' boolean default 0 , 'IsReligious' boolean default 0 , 'BorderObstacle' boolean default 0 , 'PlayerBorderObstacle' boolean default 0 , 'Capital' boolean default 0 , 'GoldenAge' boolean default 0 , 'MapCentering' boolean default 0 , 'NeverCapture' boolean default 0 , 'NukeImmune' boolean default 0 , 'AllowsWaterRoutes' boolean default 0 , 'ExtraLuxuries' boolean default 0 , 'DiplomaticVoting' boolean default 0 , 'AffectSpiesNow' boolean default 0 , 'NullifyInfluenceModifier' boolean default 0 , 'Cost' integer default 0 , 'FaithCost' integer default 0 , 'LeagueCost' integer default 0 , 'UnlockedByBelief' boolean default 0 , 'UnlockedByLeague' boolean default 0 , 'HolyCity' boolean default 0 , 'NumCityCostMod' integer default 0 , 'HurryCostModifier' integer default 0 , 'MinAreaSize' integer default 0 , 'ConquestProb' integer default 0 , 'CitiesPrereq' integer default 0 , 'LevelPrereq' integer default 0 , 'CultureRateModifier' integer default 0 , 'GlobalCultureRateModifier' integer default 0 , 'GreatPeopleRateModifier' integer default 0 , 'GlobalGreatPeopleRateModifier' integer default 0 , 'GreatGeneralRateModifier' integer default 0 , 'GreatPersonExpendGold' integer default 0 , 'GoldenAgeModifier' integer default 0 , 'UnitUpgradeCostMod' integer default 0 , 'Experience' integer default 0 , 'GlobalExperience' integer default 0 , 'FoodKept' integer default 0 , 'Airlift' boolean default 0 , 'AirModifier' integer default 0 , 'NukeModifier' integer default 0 , 'NukeExplosionRand' integer default 0 , 'HealRateChange' integer default 0 , 'Happiness' integer default 0 , 'UnmoddedHappiness' integer default 0 , 'UnhappinessModifier' integer default 0 , 'HappinessPerCity' integer default 0 , 'HappinessPerXPolicies' integer default 0 , 'CityCountUnhappinessMod' integer default 0 , 'NoOccupiedUnhappiness' boolean default 0 , 'WorkerSpeedModifier' integer default 0 , 'MilitaryProductionModifier' integer default 0 , 'SpaceProductionModifier' integer default 0 , 'GlobalSpaceProductionModifier' integer default 0 , 'BuildingProductionModifier' integer default 0 , 'WonderProductionModifier' integer default 0 , 'CityConnectionTradeRouteModifier' integer default 0 , 'CapturePlunderModifier' integer default 0 , 'PolicyCostModifier' integer default 0 , 'PlotCultureCostModifier' integer default 0 , 'GlobalPlotCultureCostModifier' integer default 0 , 'PlotBuyCostModifier' integer default 0 , 'GlobalPlotBuyCostModifier' integer default 0 , 'GlobalPopulationChange' integer default 0 , 'TechShare' integer default 0 , 'FreeTechs' integer default 0 , 'FreePolicies' integer default 0 , 'FreeGreatPeople' integer default 0 , 'MedianTechPercentChange' integer default 0 , 'Gold' integer default 0 , 'AllowsRangeStrike' boolean default 0 , 'Espionage' boolean default 0 , 'AllowsFoodTradeRoutes' boolean default 0 , 'AllowsProductionTradeRoutes' boolean default 0 , 'Defense' integer default 0 , 'ExtraCityHitPoints' integer default 0 , 'GlobalDefenseMod' integer default 0 , 'MinorFriendshipChange' integer default 0 , 'VictoryPoints' integer default 0 , 'ExtraMissionarySpreads' integer default 0 , 'ReligiousPressureModifier' integer default 0 , 'EspionageModifier' integer default 0 , 'GlobalEspionageModifier' integer default 0 , 'ExtraSpies' integer default 0 , 'SpyRankChange' integer default 0 , 'InstantSpyRankChange' integer default 0 , 'TradeRouteRecipientBonus' integer default 0 , 'TradeRouteTargetBonus' integer default 0 , 'NumTradeRouteBonus' integer default 0 , 'LandmarksTourismPercent' integer default 0 , 'InstantMilitaryIncrease' integer default 0 , 'GreatWorksTourismModifier' integer default 0 , 'XBuiltTriggersIdeologyChoice' integer default 0 , 'TradeRouteSeaDistanceModifier' integer default 0 , 'TradeRouteSeaGoldBonus' integer default 0 , 'TradeRouteLandDistanceModifier' integer default 0 , 'TradeRouteLandGoldBonus' integer default 0 , 'CityStateTradeRouteProductionModifier' integer default 0 , 'GreatScientistBeakerModifier' integer default 0 , 'BuildingClass' text default NULL , 'ArtDefineTag' text default NULL , 'NearbyTerrainRequired' text default NULL , 'ProhibitedCityTerrain' text default NULL , 'VictoryPrereq' text default NULL , 'FreeStartEra' text default NULL , 'MaxStartEra' text default NULL , 'ObsoleteTech' text default NULL , 'EnhancedYieldTech' text default NULL , 'TechEnhancedTourism' integer default 0 , 'FreeBuilding' text default NULL , 'FreeBuildingThisCity' text default NULL , 'FreePromotion' text default NULL , 'TrainedFreePromotion' text default NULL , 'FreePromotionRemoved' text default NULL , 'ReplacementBuildingClass' text default NULL , 'PrereqTech' text default NULL , 'PolicyBranchType' text default NULL , 'SpecialistType' text default NULL , 'SpecialistCount' integer default 0 , 'GreatWorkSlotType' text default NULL , 'FreeGreatWork' text default NULL , 'GreatWorkCount' integer default 0 , 'SpecialistExtraCulture' integer default 0 , 'GreatPeopleRateChange' integer default 0 , 'ExtraLeagueVotes' integer default 0 , 'CityWall' boolean default 0 , 'DisplayPosition' integer default 0 , 'PortraitIndex' integer default '-1' , 'WonderSplashImage' text default NULL , 'WonderSplashAnchor' text default 'R,T' , 'WonderSplashAudio' text , 'IconAtlas' text default NULL , 'ArtInfoCulturalVariation' boolean default 0 , 'ArtInfoEraVariation' boolean default 0 , 'ArtInfoRandomVariation' boolean default 0 , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (Strategy) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (ThemingBonusHelp) references Language_en_US(Tag), foreign key (Quote) references Language_en_US(Tag), foreign key (BuildingClass) references BuildingClasses(Type), foreign key (NearbyTerrainRequired) references Terrains(Type), foreign key (ProhibitedCityTerrain) references Terrains(Type), foreign key (VictoryPrereq) references Victories(Type), foreign key (FreeStartEra) references Eras(Type), foreign key (MaxStartEra) references Eras(Type), foreign key (ObsoleteTech) references Technologies(Type), foreign key (EnhancedYieldTech) references Technologies(Type), foreign key (FreeBuilding) references BuildingClasses(Type), foreign key (FreeBuildingThisCity) references BuildingClasses(Type), foreign key (FreePromotion) references UnitPromotions(Type), foreign key (TrainedFreePromotion) references UnitPromotions(Type), foreign key (FreePromotionRemoved) references UnitPromotions(Type), foreign key (ReplacementBuildingClass) references BuildingClasses(Type), foreign key (PrereqTech) references Technologies(Type), foreign key (PolicyBranchType) references PolicyBranchTypes(Type), foreign key (SpecialistType) references Specialists(Type), foreign key (GreatWorkSlotType) references GreatWorkSlots(Type), foreign key (FreeGreatWork) references GreatWorks(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Builds ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'DisabledHelp' text , 'Recommendation' text , 'HotKey' text , 'HotKeyAlt' text , 'HotKeyPriority' integer default 0 , 'HotKeyPriorityAlt' integer default 0 , 'OrderPriority' integer default 0 , 'AltDown' boolean default 0 , 'AltDownAlt' boolean default 0 , 'ShiftDown' boolean default 0 , 'ShiftDownAlt' boolean default 0 , 'CtrlDown' boolean default 0 , 'CtrlDownAlt' boolean default 0 , 'Time' integer , 'Cost' integer default 0 , 'CostIncreasePerImprovement' integer default 0 , 'Kill' boolean default 0 , 'Repair' boolean default 0 , 'RemoveRoute' boolean default 0 , 'Water' boolean default 0 , 'CanBeEmbarked' boolean default 0 , 'PrereqTech' text default NULL , 'ImprovementType' text default NULL , 'RouteType' text default NULL , 'EntityEvent' text default NULL , 'IconIndex' integer default '-1' , 'IconAtlas' text default NULL , 'ShowInPedia' boolean default 1 , 'ShowInTechTree' boolean default 1 , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Calendars ('ID' integer primary key autoincrement , 'Type' text , 'Description' text );

CREATE TABLE CitySizes ('ID' integer primary key autoincrement , 'Type' text  not null unique );

CREATE TABLE CitySpecialization_Flavors ('CitySpecializationType' text , 'FlavorType' text , 'Flavor' integer , foreign key (CitySpecializationType) references CitySpecializations(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE CitySpecialization_TargetYields ('CitySpecializationType' text , 'YieldType' text , 'Yield' integer , foreign key (CitySpecializationType) references CitySpecializations(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE CitySpecializations ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'YieldType' text , 'Subtype' integer , 'MustBeCoastal' boolean , 'IsWonder' boolean , 'IsDefault' boolean , 'IsOperationUnitProvider' boolean , foreign key (YieldType) references Yields(Type));

CREATE TABLE CivilianAttackPriorities ('ID' integer primary key autoincrement , 'Type' text  not null unique );

CREATE TABLE Civilization_BuildingClassOverrides ('CivilizationType' text , 'BuildingClassType' text  not null , 'BuildingType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (BuildingClassType) references BuildingClasses(Type), foreign key (BuildingType) references Buildings(Type));

CREATE TABLE Civilization_CityNames ('CivilizationType' text , 'CityName' text  not null , foreign key (CivilizationType) references Civilizations(Type), foreign key (CityName) references Language_en_US(Tag));

CREATE TABLE Civilization_DisableTechs ('CivilizationType' text , 'TechType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (TechType) references Technologies(Type));

CREATE TABLE Civilization_FreeBuildingClasses ('CivilizationType' text , 'BuildingClassType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Civilization_FreeTechs ('CivilizationType' text , 'TechType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (TechType) references Technologies(Type));

CREATE TABLE Civilization_FreeUnits ('CivilizationType' text , 'UnitClassType' text , 'UnitAIType' text , 'Count' integer , foreign key (CivilizationType) references Civilizations(Type), foreign key (UnitClassType) references UnitClasses(Type), foreign key (UnitAIType) references UnitAIInfos(Type));

CREATE TABLE Civilization_Leaders ('CivilizationType' text , 'LeaderheadType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (LeaderheadType) references Leaders(Type));

CREATE TABLE Civilization_Religions ('CivilizationType' text , 'ReligionType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (ReligionType) references Religions(Type));

CREATE TABLE Civilization_SpyNames ('CivilizationType' text , 'SpyName' text  not null , foreign key (CivilizationType) references Civilizations(Type), foreign key (SpyName) references Language_en_US(Tag));

CREATE TABLE Civilization_Start_Along_Ocean ('CivilizationType' text , 'StartAlongOcean' boolean default 0 , foreign key (CivilizationType) references Civilizations(Type));

CREATE TABLE Civilization_Start_Along_River ('CivilizationType' text , 'StartAlongRiver' boolean default 0 , foreign key (CivilizationType) references Civilizations(Type));

CREATE TABLE Civilization_Start_Place_First_Along_Ocean ('CivilizationType' text , 'PlaceFirst' boolean default 0 , foreign key (CivilizationType) references Civilizations(Type));

CREATE TABLE Civilization_Start_Region_Avoid ('CivilizationType' text , 'RegionType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (RegionType) references Regions(Type));

CREATE TABLE Civilization_Start_Region_Priority ('CivilizationType' text , 'RegionType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (RegionType) references Regions(Type));

CREATE TABLE Civilization_UnitClassOverrides ('CivilizationType' text , 'UnitClassType' text  not null , 'UnitType' text , foreign key (CivilizationType) references Civilizations(Type), foreign key (UnitClassType) references UnitClasses(Type), foreign key (UnitType) references Units(Type));

CREATE TABLE Civilizations ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text default NULL , 'CivilopediaTag' text , 'Strategy' text , 'Playable' boolean default 1 , 'AIPlayable' boolean default 1 , 'ShortDescription' text default NULL , 'Adjective' text default NULL , 'DefaultPlayerColor' text default NULL , 'ArtDefineTag' text default NULL , 'ArtStyleType' text default NULL , 'ArtStyleSuffix' text default NULL , 'ArtStylePrefix' text default NULL , 'DerivativeCiv' text default NULL , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , 'AlphaIconAtlas' text default NULL , 'MapImage' text default NULL , 'DawnOfManQuote' text default NULL , 'DawnOfManImage' text default NULL , 'DawnOfManAudio' text default NULL , 'PackageID' text default NULL , 'SoundtrackTag' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Strategy) references Language_en_US(Tag), foreign key (ShortDescription) references Language_en_US(Tag), foreign key (Adjective) references Language_en_US(Tag), foreign key (DefaultPlayerColor) references PlayerColors(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas), foreign key (AlphaIconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Climates ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'DesertPercentChange' integer default 0 , 'JungleLatitude' integer , 'HillRange' integer , 'MountainPercent' integer , 'SnowLatitudeChange' float default 0.0 , 'TundraLatitudeChange' float default 0.0 , 'GrassLatitudeChange' float default 0.0 , 'DesertBottomLatitudeChange' float default 0.0 , 'DesertTopLatitudeChange' float default 0.0 , 'IceLatitude' float , 'RandIceLatitude' float );

CREATE TABLE Colors ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Red' float default 1.0 , 'Green' float default 1.0 , 'Blue' float default 1.0 , 'Alpha' float default 1.0 );

CREATE TABLE Commands ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'DisabledHelp' text , 'HotKey' text , 'HotKeyAlt' text , 'HotKeyPriority' integer default 0 , 'HotKeyPriorityAlt' integer default 0 , 'OrderPriority' integer default 0 , 'AltDown' boolean default 0 , 'AltDownAlt' boolean default 0 , 'ShiftDown' boolean default 0 , 'ShiftDownAlt' boolean default 0 , 'CtrlDown' boolean default 0 , 'CtrlDownAlt' boolean default 0 , 'Visible' boolean default 0 , 'All' boolean default 0 , 'ConfirmCommand' boolean default 0 , 'Automate' text , 'IconIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Concepts ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Topic' text  not null , 'Description' text  not null , 'Summary' text  not null , 'AdvisorQuestion' text , 'Advisor' text  not null , 'CivilopediaPage' integer , 'CivilopediaPageText' text , 'CivilopediaHeaderType' text , 'InsertAfter' text , 'InsertBefore' text , foreign key (InsertAfter) references Concepts(Type), foreign key (InsertBefore) references Concepts(Type));

CREATE TABLE Concepts_RelatedConcept ('ConceptType' text , 'RelatedConcept' text , foreign key (ConceptType) references Concepts(Type), foreign key (RelatedConcept) references Concepts(Type));

CREATE TABLE Contacts ('ID' integer primary key autoincrement , 'Type' text  not null unique );

CREATE TABLE Controls ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'DisabledHelp' text , 'Button' text , 'HotKey' text , 'HotKeyAlt' text , 'HotKeyPriority' integer default 0 , 'HotKeyPriorityAlt' integer default 0 , 'AltDown' boolean default 0 , 'AltDownAlt' boolean default 0 , 'ShiftDown' boolean default 0 , 'ShiftDownAlt' boolean default 0 , 'CtrlDown' boolean default 0 , 'CtrlDownAlt' boolean default 0 );

CREATE TABLE Cursors ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'CursorPath' text );

CREATE TABLE Defines ('Name' text primary key , 'Value' variant );

CREATE TABLE DenialInfos ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE Diplomacy_Responses ('LeaderType' string , 'ResponseType' string , 'Response' string , 'Bias' integer default 1 );

CREATE TABLE Domains ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE DownloadableContent(	"PackageID" TEXT NOT NULL,
									"FriendlyNameKey" TEXT,
									"DescriptionKey" TEXT,
									"Version" INTEGER DEFAULT 1,
									"IsFiraxisContent" INTEGER DEFAULT 0,
									"IsActive" INTEGER DEFAULT 0,
									"IsBaseContentUpgrade" INTEGER DEFAULT 0);

CREATE TABLE EmphasizeInfo_Yields ('EmphasizeType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (EmphasizeType) references EmphasizeInfos(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE EmphasizeInfos ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Strategy' text , 'AvoidGrowth' boolean , 'GreatPeople' boolean );

CREATE TABLE EntityEvent_AnimationPaths ('EntityEventType' text , 'AnimationPathType' text , foreign key (EntityEventType) references EntityEvents(Type), foreign key (AnimationPathType) references AnimationPaths(Type));

CREATE TABLE EntityEvents ('ID' integer primary key autoincrement , 'Type' text , 'UpdateFormation' boolean default 0 );

CREATE TABLE Era_CitySoundscapes ('EraType' text , 'CitySizeType' text , 'SoundscapeScript' text , foreign key (EraType) references Eras(Type), foreign key (CitySizeType) references CitySizes(Type));

CREATE TABLE Era_NewEraVOs ('EraType' text , 'VOScript' text , foreign key (EraType) references Eras(Type));

CREATE TABLE Era_Soundtracks ('EraType' text , 'SoundTrack' text , foreign key (EraType) references Eras(Type));

CREATE TABLE Eras ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'ShortDescription' text , 'Abbreviation' text , 'ArtPrefix' text , 'Strategy' text , 'NoGoodies' boolean default 0 , 'NoBarbUnits' boolean default 0 , 'NoReligion' boolean default 0 , 'FirstSoundtrackFirst' boolean default 0 , 'ResearchAgreementCost' integer default 0 , 'EmbarkedUnitDefense' integer default 0 , 'StartingUnitMultiplier' integer default 0 , 'StartingDefenseUnits' integer default 0 , 'StartingWorkerUnits' integer default 0 , 'StartingExploreUnits' integer default 0 , 'StartingGold' integer default 0 , 'StartingCulture' integer default 0 , 'FreePopulation' integer default 0 , 'LaterEraBuildingConstructMod' integer default 0 , 'StartPercent' integer default 0 , 'BuildingMaintenancePercent' integer default 0 , 'GrowthPercent' integer default 0 , 'TrainPercent' integer default 0 , 'ConstructPercent' integer default 0 , 'CreatePercent' integer default 0 , 'ResearchPercent' integer default 0 , 'BuildPercent' integer default 0 , 'ImprovementPercent' integer default 0 , 'GreatPeoplePercent' integer default 0 , 'CulturePercent' integer default 0 , 'TradeRouteFoodBonusTimes100' integer default 0 , 'TradeRouteProductionBonusTimes100' integer default 0 , 'EventChancePerTurn' integer default 0 , 'SpiesGrantedForPlayer' integer default 0 , 'SpiesGrantedForEveryone' integer default 0 , 'FaithCostMultiplier' integer default 0 , 'DiploEmphasisReligion' integer default 0 , 'DiploEmphasisLatePolicies' integer default 0 , 'LeaguePercent' integer default 0 , 'WarmongerPercent' integer default 0 , 'SoundtrackSpace' integer default 0 , 'CityBombardEffectTag' text , 'AudioUnitVictoryScript' text , 'AudioUnitDefeatScript' text , 'CityArtType' text );

CREATE TABLE FakeFeatures ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'ArtDefineTag' text , 'StartingLocationWeight' integer default 0 , 'Movement' integer default 0 , 'SeeThrough' integer default 0 , 'Defense' integer default 0 , 'InfluenceCost' integer default 0 , 'AppearanceProbability' integer default 0 , 'DisappearanceProbability' integer default 0 , 'Growth' integer default 0 , 'GrowthTerrainType' text , 'TurnDamage' integer default 0 , 'YieldNotAdditive' boolean default 0 , 'NoCoast' boolean default 0 , 'NoRiver' boolean default 0 , 'NoAdjacent' boolean default 0 , 'RequiresFlatlands' boolean default 0 , 'RequiresRiver' boolean default 0 , 'AddsFreshWater' boolean default 0 , 'Impassable' boolean default 0 , 'NoCity' boolean default 0 , 'NoImprovement' boolean default 0 , 'VisibleAlways' boolean default 0 , 'NukeImmune' boolean default 0 , 'NaturalWonder' boolean default 0 , 'Rough' boolean default 0 , 'WorldSoundscapeAudioScript' text , 'EffectType' text , 'EffectProbability' integer default 0 , 'EffectTypeTag' text , 'AdvancedStartRemoveCost' integer default 0 , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (GrowthTerrainType) references Terrains(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Feature_HillsYieldChanges ('FeatureType' text , 'YieldType' text , 'Yield' integer , foreign key (FeatureType) references Features(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Feature_RiverYieldChanges ('FeatureType' text , 'YieldType' text , 'Yield' integer , foreign key (FeatureType) references Features(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Feature_TerrainBooleans ('FeatureType' text , 'TerrainType' text , foreign key (FeatureType) references Features(Type), foreign key (TerrainType) references Terrains(Type));

CREATE TABLE Feature_YieldChanges ('FeatureType' text , 'YieldType' text , 'Yield' integer , foreign key (YieldType) references Yields(Type));

CREATE TABLE Features ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'Help' text default NULL , 'ArtDefineTag' text , 'StartingLocationWeight' integer default 0 , 'Movement' integer default 0 , 'SeeThrough' integer default 0 , 'Defense' integer default 0 , 'InfluenceCost' integer default 0 , 'AppearanceProbability' integer default 0 , 'DisappearanceProbability' integer default 0 , 'Growth' integer default 0 , 'GrowthTerrainType' text , 'TurnDamage' integer default 0 , 'AdjacentUnitFreePromotion' text , 'FirstFinderGold' integer default 0 , 'InBorderHappiness' integer default 0 , 'OccurrenceFrequency' integer default 0 , 'YieldNotAdditive' boolean default 0 , 'NoCoast' boolean default 0 , 'NoRiver' boolean default 0 , 'NoAdjacent' boolean default 0 , 'RequiresFlatlands' boolean default 0 , 'RequiresRiver' boolean default 0 , 'AddsFreshWater' boolean default 0 , 'Impassable' boolean default 0 , 'NoCity' boolean default 0 , 'NoImprovement' boolean default 0 , 'VisibleAlways' boolean default 0 , 'NukeImmune' boolean default 0 , 'NaturalWonder' boolean default 0 , 'Rough' boolean default 0 , 'WorldSoundscapeAudioScript' text , 'EffectType' text , 'EffectProbability' integer default 0 , 'EffectTypeTag' text , 'AdvancedStartRemoveCost' integer default 0 , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (GrowthTerrainType) references Terrains(Type), foreign key (AdjacentUnitFreePromotion) references UnitPromotions(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Flavors ('ID' integer primary key autoincrement , 'Type' text  not null unique );

CREATE TABLE GameOptions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'Default' boolean default 0 , 'Visible' boolean default 1 , 'SupportsSinglePlayer' boolean default 1 , 'SupportsMultiplayer' boolean default 1 );

CREATE TABLE GameSpeed_Turns ('GameSpeedType' text , 'MonthIncrement' integer , 'TurnsPerIncrement' integer , foreign key (GameSpeedType) references GameSpeeds(Type));

CREATE TABLE GameSpeeds ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'DealDuration' integer default 0 , 'GrowthPercent' integer default 0 , 'TrainPercent' integer default 0 , 'ConstructPercent' integer default 0 , 'CreatePercent' integer default 0 , 'ResearchPercent' integer default 0 , 'GoldPercent' integer default 0 , 'GoldGiftMod' integer default 0 , 'BuildPercent' integer default 0 , 'ImprovementPercent' integer default 0 , 'GreatPeoplePercent' integer default 0 , 'CulturePercent' integer default 0 , 'FaithPercent' integer default 0 , 'BarbPercent' integer default 0 , 'FeatureProductionPercent' integer default 0 , 'UnitDiscoverPercent' integer default 0 , 'UnitHurryPercent' integer default 0 , 'UnitTradePercent' integer default 0 , 'GoldenAgePercent' integer default 0 , 'HurryPercent' integer default 0 , 'InflationPercent' integer default 0 , 'InflationOffset' integer default 0 , 'ReligiousPressureAdjacentCity' integer default 0 , 'VictoryDelayPercent' integer default 0 , 'MinorCivElectionFreqMod' integer default 0 , 'OpinionDurationPercent' integer default 0 , 'SpyRatePercent' integer default 0 , 'PeaceDealDuration' integer default 0 , 'RelationshipDuration' integer default 0 , 'LeaguePercent' integer default 0 , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE GoodyHuts ('ID' integer primary key autoincrement , 'Type' text unique , 'Description' text , 'ChooseDescription' text , 'Sound' text , 'Gold' integer default 0 , 'NumGoldRandRolls' integer default 0 , 'GoldRandAmount' integer default 0 , 'MapOffset' integer default 0 , 'MapRange' integer default 0 , 'MapProb' integer default 0 , 'Experience' integer default 0 , 'Healing' integer default 0 , 'DamagePrereq' integer default 0 , 'Population' integer default 0 , 'Culture' integer default 0 , 'Faith' integer default 0 , 'ProphetPercent' integer default 0 , 'RevealNearbyBarbariansRange' integer default 0 , 'Tech' boolean default 0 , 'RevealUnknownResource' boolean default 0 , 'UpgradeUnit' boolean default 0 , 'PantheonFaith' boolean default 0 , 'Bad' boolean default 0 , 'UnitClass' text default NULL , 'BarbarianUnitClass' text default NULL , 'BarbarianUnitProb' integer default 0 , 'MinBarbarians' integer default 0 );

CREATE TABLE GreatWorkArtifactClasses ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Value' integer unique );

CREATE TABLE GreatWorkClasses ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'SlotType' text , foreign key (SlotType) references GreatWorkSlots(Type));

CREATE TABLE GreatWorkSlots ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'SlotsToolTipText' text  not null , 'EmptyToolTipText' text  not null , 'FilledIcon' text  not null , 'EmptyIcon' text  not null , foreign key (SlotsToolTipText) references Language_en_US(Tag), foreign key (EmptyToolTipText) references Language_en_US(Tag));

CREATE TABLE GreatWorks ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text  not null , 'GreatWorkClassType' text , 'ArtifactClassType' text , 'EraType' text , 'Image' text , 'Audio' text , 'Quote' text , 'ArchaeologyOnly' boolean default 0 , foreign key (Description) references Language_en_US(Tag), foreign key (GreatWorkClassType) references GreatWorkClasses(Type), foreign key (ArtifactClassType) references GreatWorkArtifactClasses(Type), foreign key (EraType) references Eras(Type));

CREATE TABLE HandicapInfo_AIFreeTechs ('HandicapType' text , 'TechType' text , foreign key (HandicapType) references HandicapInfos(Type), foreign key (TechType) references Technologies(Type));

CREATE TABLE HandicapInfo_FreeTechs ('HandicapType' text , 'TechType' text , foreign key (HandicapType) references HandicapInfos(Type), foreign key (TechType) references Technologies(Type));

CREATE TABLE HandicapInfo_Goodies ('HandicapType' text , 'GoodyType' text , foreign key (HandicapType) references HandicapInfos(Type), foreign key (GoodyType) references GoodyHuts(Type));

CREATE TABLE HandicapInfos ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'StartingLocPercent' integer default 0 , 'AdvancedStartPointsMod' integer default 0 , 'StartingPolicyPoints' integer default 0 , 'HappinessDefault' integer default 0 , 'ExtraHappinessPerLuxury' integer default 0 , 'NumCitiesUnhappinessMod' integer default 0 , 'PopulationUnhappinessMod' integer default 0 , 'Gold' integer default 0 , 'GoldFreeUnits' integer default 0 , 'ProductionFreeUnits' integer default 0 , 'ProductionFreeUnitsPerCity' integer default 0 , 'ProductionFreeUnitsPopulationPercent' integer default 0 , 'RouteCostPercent' integer default 0 , 'UnitCostPercent' integer default 0 , 'BuildingCostPercent' integer default 0 , 'ResearchPercent' integer default 0 , 'PolicyPercent' integer default 0 , 'ImprovementCostPercent' integer default 0 , 'CityProductionNumOptionsConsidered' integer default 0 , 'TechNumOptionsConsidered' integer default 0 , 'PolicyNumOptionsConsidered' integer default 0 , 'InflationPercent' integer default 100 , 'FreeCulturePerTurn' integer default 0 , 'AttitudeChange' integer default 0 , 'NoTechTradeModifier' integer default 0 , 'TechTradeKnownModifier' integer default 0 , 'BarbCampGold' integer default 0 , 'BarbSpawnMod' integer default 0 , 'BarbarianBonus' integer default 0 , 'AIBarbarianBonus' integer default 0 , 'EarliestBarbarianReleaseTurn' integer default 0 , 'BarbarianLandTargetRange' integer default 0 , 'BarbarianSeaTargetRange' integer default 0 , 'StartingDefenseUnits' integer default 0 , 'StartingWorkerUnits' integer default 0 , 'StartingExploreUnits' integer default 0 , 'AIStartingUnitMultiplier' integer default 0 , 'AIStartingDefenseUnits' integer default 0 , 'AIStartingWorkerUnits' integer default 0 , 'AIStartingExploreUnits' integer default 0 , 'AIDeclareWarProb' integer default 0 , 'AIWorkRateModifier' integer default 0 , 'AIUnhappinessPercent' integer default 0 , 'AIGrowthPercent' integer default 0 , 'AITrainPercent' integer default 0 , 'AIWorldTrainPercent' integer default 0 , 'AIConstructPercent' integer default 0 , 'AIWorldConstructPercent' integer default 0 , 'AICreatePercent' integer default 0 , 'AIWorldCreatePercent' integer default 0 , 'AIBuildingCostPercent' integer default 0 , 'AIUnitCostPercent' integer default 0 , 'AIUnitSupplyPercent' integer default 0 , 'AIUnitUpgradePercent' integer default 0 , 'AIInflationPercent' integer default 100 , 'AIPerEraModifier' integer default 0 , 'AIAdvancedStartPercent' integer default 0 , 'AIFreeXP' integer default 0 , 'AIFreeXPPercent' integer default 0 , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE HistoricRankings ('ID' integer primary key autoincrement , 'HistoricLeader' text , 'LeaderQuote' text , 'LeaderScore' integer default 0 );

CREATE TABLE HurryInfos ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'PolicyPrereq' text , 'GoldPerProduction' integer default 0 , 'ProductionPerPopulation' integer default 0 , 'GoldPerBeaker' integer default 0 , 'GoldPerCulture' integer default 0 , foreign key (PolicyPrereq) references Policies(Type));

CREATE TABLE IconFontMapping ('IconName' text primary key , 'IconMapping' integer , 'IconFontTexture' text default 'ICON_FONT_TEXTURE_DEFAULT' , foreign key (IconFontTexture) references IconFontTextures(IconFontTexture));

CREATE TABLE IconFontTextures ('IconFontTexture' text primary key , 'IconFontTextureFile' text );

CREATE TABLE IconTextureAtlases ('Atlas' text  not null , 'IconSize' integer  not null , 'Filename' text  not null , 'IconsPerRow' text  not null , 'IconsPerColumn' text  not null );

CREATE TABLE Improvement_AdjacentCityYields ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_AdjacentMountainYieldChanges ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_CoastalLandYields ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_Flavors ('ImprovementType' text , 'FlavorType' text , 'Flavor' integer  not null , foreign key (ImprovementType) references Improvements(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Improvement_FreshWaterYields ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_HillsYields ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_PrereqNatureYields ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_ResourceType_Yields ('ImprovementType' text , 'ResourceType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (ResourceType) references Resources(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_ResourceTypes ('ImprovementType' text , 'ResourceType' text , 'ResourceMakesValid' boolean default 1 , 'ResourceTrade' boolean default 1 , 'DiscoveryRand' integer default 0 , 'QuantityRequirement' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Improvement_RiverSideYields ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_RouteYieldChanges ('ImprovementType' text , 'RouteType' text , 'YieldType' text , 'Yield' integer , foreign key (ImprovementType) references Improvements(Type), foreign key (RouteType) references Routes(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_TechFreshWaterYieldChanges ('ImprovementType' text , 'TechType' text , 'YieldType' text , 'Yield' integer , foreign key (ImprovementType) references Improvements(Type), foreign key (TechType) references Technologies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_TechNoFreshWaterYieldChanges ('ImprovementType' text , 'TechType' text , 'YieldType' text , 'Yield' integer , foreign key (ImprovementType) references Improvements(Type), foreign key (TechType) references Technologies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_TechYieldChanges ('ImprovementType' text , 'TechType' text , 'YieldType' text , 'Yield' integer , foreign key (ImprovementType) references Improvements(Type), foreign key (TechType) references Technologies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_ValidFeatures ('ImprovementType' text , 'FeatureType' text , foreign key (ImprovementType) references Improvements(Type), foreign key (FeatureType) references Features(Type));

CREATE TABLE Improvement_ValidImprovements ('ImprovementType' text , 'PrereqImprovement' text , foreign key (ImprovementType) references Improvements(Type), foreign key (PrereqImprovement) references Improvements(Type));

CREATE TABLE Improvement_ValidTerrains ('ImprovementType' text , 'TerrainType' text , foreign key (ImprovementType) references Improvements(Type), foreign key (TerrainType) references Terrains(Type));

CREATE TABLE Improvement_YieldPerEra ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvement_Yields ('ImprovementType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Improvements ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'Help' text , 'ArtDefineTag' text , 'WorldSoundscapeAudioScript' text , 'ImprovementPillage' text default NULL , 'ImprovementUpgrade' text default NULL , 'SpecificCivRequired' boolean default 0 , 'CivilizationType' text default NULL , 'HillsMakesValid' boolean default 0 , 'FreshWaterMakesValid' boolean default 0 , 'RiverSideMakesValid' boolean default 0 , 'NoFreshWater' boolean default 0 , 'RequiresFlatlands' boolean default 0 , 'RequiresFlatlandsOrFreshWater' boolean default 0 , 'RequiresFeature' boolean default 0 , 'RequiresImprovement' boolean default 0 , 'RemovesResource' boolean default 0 , 'PromptWhenComplete' boolean default 0 , 'Coastal' boolean default 0 , 'Water' boolean default 0 , 'DestroyedWhenPillaged' boolean default 0 , 'DisplacePillager' boolean default 0 , 'BuildableOnResources' boolean default 0 , 'BarbarianCamp' boolean default 0 , 'Goody' boolean default 0 , 'Permanent' boolean default 0 , 'OutsideBorders' boolean default 0 , 'InAdjacentFriendly' boolean default 0 , 'IgnoreOwnership' boolean default 0 , 'OnlyCityStateTerritory' boolean default 0 , 'GraphicalOnly' boolean default 0 , 'CreatedByGreatPerson' boolean default 0 , 'NoTwoAdjacent' boolean default 0 , 'AdjacentLuxury' boolean default 0 , 'AllowsWalkWater' boolean default 0 , 'CultureAdjacentSameType' integer default 0 , 'TilesPerGoody' integer default 0 , 'GoodyRange' integer default 0 , 'FeatureGrowth' integer default 0 , 'UpgradeTime' integer default 0 , 'RiverSideUpgradeMod' integer default 0 , 'CoastalLandUpgradeMod' integer default 0 , 'HillsUpgradeMod' integer default 0 , 'FreshWaterUpgradeMod' integer default 0 , 'DefenseModifier' integer default 0 , 'NearbyEnemyDamage' integer default 0 , 'PillageGold' integer default 0 , 'ResourceExtractionMod' integer default 0 , 'LuxuryCopiesSiphonedFromMinor' integer default 0 , 'GoldMaintenance' integer default 0 , 'CultureBombRadius' integer default 0 , 'RequiresXAdjacentLand' integer default '-1' , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (ImprovementPillage) references Improvements(Type), foreign key (ImprovementUpgrade) references Improvements(Type), foreign key (CivilizationType) references Civilizations(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE InterfaceModes ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'DisabledHelp' text , 'CursorType' text , 'Mission' text , 'HotKey' text , 'HotKeyAlt' text , 'HotKeyPriority' integer default 0 , 'HotKeyPriorityAlt' integer default 0 , 'OrderPriority' integer default 0 , 'AltDown' boolean default 0 , 'AltDownAlt' boolean default 0 , 'ShiftDown' boolean default 0 , 'ShiftDownAlt' boolean default 0 , 'CtrlDown' boolean default 0 , 'CtrlDownAlt' boolean default 0 , 'Visible' boolean default 0 , 'GotoPlot' boolean default 0 , 'HighlightPlot' boolean default 0 , 'SelectType' boolean default 0 , 'SelectAll' boolean default 0 , 'IconIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE InvisibleInfos ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE Leader_Flavors ('LeaderType' text , 'FlavorType' text , 'Flavor' integer default '-1' , foreign key (LeaderType) references Leaders(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Leader_MajorCivApproachBiases ('LeaderType' text , 'MajorCivApproachType' text , 'Bias' integer , foreign key (LeaderType) references Leaders(Type), foreign key (MajorCivApproachType) references MajorCivApproachTypes(Type));

CREATE TABLE Leader_MinorCivApproachBiases ('LeaderType' text , 'MinorCivApproachType' text , 'Bias' integer , foreign key (LeaderType) references Leaders(Type), foreign key (MinorCivApproachType) references MinorCivApproachTypes(Type));

CREATE TABLE Leader_Traits ('LeaderType' text , 'TraitType' text , foreign key (LeaderType) references Leaders(Type), foreign key (TraitType) references Traits(Type));

CREATE TABLE Leaders ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'CivilopediaTag' text , 'ArtDefineTag' text , 'VictoryCompetitiveness' integer default 0 , 'WonderCompetitiveness' integer default 0 , 'MinorCivCompetitiveness' integer default 0 , 'Boldness' integer default 0 , 'DiploBalance' integer default 0 , 'WarmongerHate' integer default 0 , 'WorkAgainstWillingness' integer default 0 , 'WorkWithWillingness' integer default 0 , 'DenounceWillingness' integer default 0 , 'DoFWillingness' integer default 0 , 'Loyalty' integer default 0 , 'Neediness' integer default 0 , 'Forgiveness' integer default 0 , 'Chattiness' integer default 0 , 'Meanness' integer default 0 , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , 'PackageID' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE LeagueNames ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'NameKey' text default NULL , foreign key (NameKey) references Language_en_US(Tag));

CREATE TABLE LeagueProjectRewards ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text default NULL , 'Help' text default NULL , 'Building' text default NULL , 'Happiness' integer default 0 , 'FreeSocialPolicies' integer default 0 , 'CultureBonusTurns' integer default 0 , 'TourismBonusTurns' integer default 0 , 'GoldenAgePoints' integer default 0 , 'CityStateInfluenceBoost' integer default 0 , 'BaseBeakersTurnsToCount' integer default 0 , 'FreeUnitClass' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (Building) references Buildings(Type), foreign key (FreeUnitClass) references UnitClasses(Type));

CREATE TABLE LeagueProjects ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text default NULL , 'Help' text default NULL , 'ProjectSplashImage' text default NULL , 'Process' text default NULL , 'CostPerPlayer' integer default 0 , 'RewardTier1' text default NULL , 'RewardTier2' text default NULL , 'RewardTier3' text default NULL , 'PortraitIndex' integer default 0 , 'IconAtlas' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (Process) references Processes(Type), foreign key (RewardTier1) references LeagueProjectRewards(Type), foreign key (RewardTier2) references LeagueProjectRewards(Type), foreign key (RewardTier3) references LeagueProjectRewards(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE LeagueSpecialSessions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text default NULL , 'Help' text default NULL , 'SessionSplashImage' text default NULL , 'EraTrigger' text default NULL , 'ImmediateProposal' text default NULL , 'RecurringProposal' text default NULL , 'TurnsBetweenSessions' integer default 0 , 'CivDelegates' integer default 0 , 'HostDelegates' integer default 0 , 'CityStateDelegates' integer default 0 , 'UnitedNations' boolean default 0 , foreign key (Description) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (EraTrigger) references Eras(Type), foreign key (ImmediateProposal) references Resolutions(Type), foreign key (RecurringProposal) references Resolutions(Type));

CREATE TABLE MajorCivApproachTypes ('ID' integer primary key autoincrement , 'Type' text  not null unique );

CREATE TABLE MapScriptOptionPossibleValues('FileName' TEXT NOT NULL COLLATE NOCASE, 'OptionID' TEXT NOT NULL, 'Name' TEXT NOT NULL, 'Description' TEXT, 'Value' INTEGER NOT NULL, 'SortIndex' INTEGER NOT NULL);

CREATE TABLE MapScriptOptions('FileName' TEXT NOT NULL COLLATE NOCASE, 'OptionID' TEXT NOT NULL, 'Name' TEXT NOT NULL, 'Description' TEXT, 'ReadOnly' INTEGER DEFAULT 0, 'Hidden' INTEGER DEFAULT 0, 'DefaultValue' INTEGER NOT NULL, 'SortPriority' INTEGER NOT NULL);

CREATE TABLE MapScriptRequiredDLC('FileName' TEXT NOT NULL COLLATE NOCASE, 'PackageID' TEXT NOT NULL);

CREATE TABLE MapScripts('FileName' TEXT PRIMARY KEY COLLATE NOCASE,
						'Name' TEXT NOT NULL,
						'Description' TEXT,
						'IsAdvancedMap' INTEGER DEFAULT 0,
						'SupportsSinglePlayer' INTEGER DEFAULT 1,
						'SupportsMultiplayer' INTEGER DEFAULT 1,
						'DefaultCityStates' INTEGER,
						'Hidden' INTEGER DEFAULT 0,
						'IconIndex' INTEGER DEFAULT 0,
						'IconAtlas' TEXT DEFAULT 'WORLDTYPE_ATLAS',
						'FolderType' TEXT DEFAULT NULL,
						FOREIGN KEY('FolderType') REFERENCES Map_Folders('Type'));

CREATE TABLE Map_Folders(	'Type' TEXT NOT NULL,
							'ParentType' TEXT,
							'Title' TEXT NOT NULL,
							'Description' TEXT NOT NULL,
							'IconIndex' INTEGER DEFAULT 0,
							'IconAtlas' TEXT DEFAULT 'WORLDTYPE_ATLAS',
							PRIMARY KEY('Type'));

CREATE TABLE Map_Sizes(	'MapType' TEXT NOT NULL,
						'WorldSizeType' TEXT NOT NULL,
						'FileName' TEXT NOT NULL,
						PRIMARY KEY('MapType', 'WorldSizeType'),
						FOREIGN KEY('MapType') REFERENCES Maps('Type'));

CREATE TABLE Maps('Type' TEXT PRIMARY KEY,
				  'Name' TEXT NOT NULL,
				  'Description' TEXT NOT NULL,
				  'FolderType' TEXT DEFAULT NULL,
				  'IconIndex' INTEGER DEFAULT 0,
				  'IconAtlas' TEXT DEFAULT 'WORLDTYPE_ATLAS',
				  FOREIGN KEY('FolderType') REFERENCES Map_Folders('Type'));

CREATE TABLE MemoryInfos ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE MinorCivApproachTypes ('ID' integer primary key autoincrement , 'Type' text  not null unique );

CREATE TABLE MinorCivTraits ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'TraitIcon' text default NULL , 'TraitTitleIcon' text default NULL , 'BackgroundImage' text );

CREATE TABLE MinorCivTraits_Status ('Type' text , 'StatusIcon' text , 'PositiveStatusMeter' text , 'NegativeStatusMeter' text , 'StatusMeterIconAtlasIndex' integer );

CREATE TABLE MinorCivilization_CityNames ('MinorCivType' text , 'CityName' text  not null , foreign key (MinorCivType) references MinorCivilizations(Type));

CREATE TABLE MinorCivilization_Flavors ('MinorCivType' text , 'FlavorType' text , 'Flavor' integer default '-1' , foreign key (MinorCivType) references MinorCivilizations(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE MinorCivilizations ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'ShortDescription' text , 'Adjective' text , 'ArtDefineTag' text , 'DefaultPlayerColor' text default NULL , 'ArtStyleType' text default NULL , 'ArtStyleSuffix' text default NULL , 'ArtStylePrefix' text default NULL , 'MinorCivTrait' text  not null , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (ShortDescription) references Language_en_US(Tag), foreign key (Adjective) references Language_en_US(Tag), foreign key (MinorCivTrait) references MinorCivTraits(Type));

CREATE TABLE Missions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'DisabledHelp' text , 'HotKey' text , 'HotKeyAlt' text , 'HotKeyPriority' integer default 0 , 'HotKeyPriorityAlt' integer default 0 , 'OrderPriority' integer default 0 , 'AltDown' boolean default 0 , 'AltDownAlt' boolean default 0 , 'ShiftDown' boolean default 0 , 'ShiftDownAlt' boolean default 0 , 'CtrlDown' boolean default 0 , 'CtrlDownAlt' boolean default 0 , 'Visible' boolean default 0 , 'Waypoint' text default NULL , 'Time' integer , 'Target' boolean , 'Build' boolean , 'Sound' boolean , 'EntityEventType' text , 'IconIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (DisabledHelp) references Language_en_US(Tag), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Months ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE MovementRates ('Type' text  not null , 'NumHexes' integer  not null , 'TotalTime' float , 'EaseIn' float , 'EaseOut' float , 'IndividualOffset' float , 'RowOffset' float , 'CurveRoll' float , 'PathSubdivision' integer );

CREATE TABLE MultiUnitFormation_SlotEntries ('MultiUnitFormationType' text , 'PrimaryUnitType' text , 'SecondaryUnitType' text , 'MultiUnitPositionType' text , 'RequiredSlot' boolean , foreign key (MultiUnitFormationType) references MultiUnitFormations(Type), foreign key (PrimaryUnitType) references UnitAIInfos(Type), foreign key (SecondaryUnitType) references UnitAIInfos(Type), foreign key (MultiUnitPositionType) references MultiUnitPositions(Type));

CREATE TABLE MultiUnitFormations ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Name' text , 'RequiresNavalUnitConsistency' boolean default 0 );

CREATE TABLE MultiUnitPositions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Name' text );

CREATE TABLE MultiplayerOptions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'Default' boolean default 0 );

CREATE TABLE Natural_Wonder_Placement ('ID' integer primary key autoincrement , 'NaturalWonderType' text  not null unique , 'EligibilityMethodNumber' integer default '-1' , 'OccurrenceFrequency' integer default 10 , 'RequireBiggestLandmass' boolean default 0 , 'AvoidBiggestLandmass' boolean default 0 , 'RequireFreshWater' boolean default 0 , 'AvoidFreshWater' boolean default 1 , 'LandBased' boolean default 1 , 'RequireLandAdjacentToOcean' boolean default 0 , 'AvoidLandAdjacentToOcean' boolean default 0 , 'RequireLandOnePlotInland' boolean default 0 , 'AvoidLandOnePlotInland' boolean default 0 , 'RequireLandTwoOrMorePlotsInland' boolean default 0 , 'AvoidLandTwoOrMorePlotsInland' boolean default 0 , 'CoreTileCanBeAnyPlotType' boolean default 1 , 'CoreTileCanBeFlatland' boolean default 0 , 'CoreTileCanBeHills' boolean default 0 , 'CoreTileCanBeMountain' boolean default 0 , 'CoreTileCanBeOcean' boolean default 0 , 'CoreTileCanBeAnyTerrainType' boolean default 1 , 'CoreTileCanBeGrass' boolean default 0 , 'CoreTileCanBePlains' boolean default 0 , 'CoreTileCanBeDesert' boolean default 0 , 'CoreTileCanBeTundra' boolean default 0 , 'CoreTileCanBeSnow' boolean default 0 , 'CoreTileCanBeShallowWater' boolean default 0 , 'CoreTileCanBeDeepWater' boolean default 0 , 'CoreTileCanBeAnyFeatureType' boolean default 1 , 'CoreTileCanBeNoFeature' boolean default 0 , 'CoreTileCanBeForest' boolean default 0 , 'CoreTileCanBeJungle' boolean default 0 , 'CoreTileCanBeOasis' boolean default 0 , 'CoreTileCanBeFloodPlains' boolean default 0 , 'CoreTileCanBeMarsh' boolean default 0 , 'CoreTileCanBeIce' boolean default 0 , 'CoreTileCanBeAtoll' boolean default 0 , 'AdjacentTilesCareAboutPlotTypes' boolean default 0 , 'AdjacentTilesAvoidAnyland' boolean default 0 , 'AdjacentTilesRequireFlatland' boolean default 0 , 'RequiredNumberOfAdjacentFlatland' integer default 0 , 'AdjacentTilesRequireHills' boolean default 0 , 'RequiredNumberOfAdjacentHills' integer default 0 , 'AdjacentTilesRequireMountain' boolean default 0 , 'RequiredNumberOfAdjacentMountain' integer default 0 , 'AdjacentTilesRequireHillsPlusMountains' boolean default 0 , 'RequiredNumberOfAdjacentHillsPlusMountains' integer default 0 , 'AdjacentTilesRequireOcean' boolean default 0 , 'RequiredNumberOfAdjacentOcean' integer default 0 , 'AdjacentTilesAvoidFlatland' boolean default 0 , 'MaximumAllowedAdjacentFlatland' integer default 99 , 'AdjacentTilesAvoidHills' boolean default 0 , 'MaximumAllowedAdjacentHills' integer default 99 , 'AdjacentTilesAvoidMountain' boolean default 0 , 'MaximumAllowedAdjacentMountain' integer default 99 , 'AdjacentTilesAvoidHillsPlusMountains' boolean default 0 , 'MaximumAllowedAdjacentHillsPlusMountains' integer default 99 , 'AdjacentTilesAvoidOcean' boolean default 0 , 'MaximumAllowedAdjacentOcean' integer default 99 , 'AdjacentTilesCareAboutTerrainTypes' boolean default 0 , 'AdjacentTilesRequireGrass' boolean default 0 , 'RequiredNumberOfAdjacentGrass' integer default 0 , 'AdjacentTilesRequirePlains' boolean default 0 , 'RequiredNumberOfAdjacentPlains' integer default 0 , 'AdjacentTilesRequireDesert' boolean default 0 , 'RequiredNumberOfAdjacentDesert' integer default 0 , 'AdjacentTilesRequireTundra' boolean default 0 , 'RequiredNumberOfAdjacentTundra' integer default 0 , 'AdjacentTilesRequireSnow' boolean default 0 , 'RequiredNumberOfAdjacentSnow' integer default 0 , 'AdjacentTilesRequireShallowWater' boolean default 0 , 'RequiredNumberOfAdjacentShallowWater' integer default 0 , 'AdjacentTilesRequireDeepWater' boolean default 0 , 'RequiredNumberOfAdjacentDeepWater' integer default 0 , 'AdjacentTilesAvoidGrass' boolean default 0 , 'MaximumAllowedAdjacentGrass' integer default 99 , 'AdjacentTilesAvoidPlains' boolean default 0 , 'MaximumAllowedAdjacentPlains' integer default 99 , 'AdjacentTilesAvoidDesert' boolean default 0 , 'MaximumAllowedAdjacentDesert' integer default 99 , 'AdjacentTilesAvoidTundra' boolean default 0 , 'MaximumAllowedAdjacentTundra' integer default 99 , 'AdjacentTilesAvoidSnow' boolean default 1 , 'MaximumAllowedAdjacentSnow' integer default 0 , 'AdjacentTilesAvoidShallowWater' boolean default 0 , 'MaximumAllowedAdjacentShallowWater' integer default 99 , 'AdjacentTilesAvoidDeepWater' boolean default 0 , 'MaximumAllowedAdjacentDeepWater' integer default 99 , 'AdjacentTilesCareAboutFeatureTypes' boolean default 0 , 'AdjacentTilesRequireNoFeature' boolean default 0 , 'RequiredNumberOfAdjacentNoFeature' integer default 0 , 'AdjacentTilesRequireForest' boolean default 0 , 'RequiredNumberOfAdjacentForest' integer default 0 , 'AdjacentTilesRequireJungle' boolean default 0 , 'RequiredNumberOfAdjacentJungle' integer default 0 , 'AdjacentTilesRequireOasis' boolean default 0 , 'RequiredNumberOfAdjacentOasis' integer default 0 , 'AdjacentTilesRequireFloodPlains' boolean default 0 , 'RequiredNumberOfAdjacentFloodPlains' integer default 0 , 'AdjacentTilesRequireMarsh' boolean default 0 , 'RequiredNumberOfAdjacentMarsh' integer default 0 , 'AdjacentTilesRequireIce' boolean default 0 , 'RequiredNumberOfAdjacentIce' integer default 0 , 'AdjacentTilesRequireAtoll' boolean default 0 , 'RequiredNumberOfAdjacentAtoll' integer default 0 , 'AdjacentTilesAvoidNoFeature' boolean default 0 , 'MaximumAllowedAdjacentNoFeature' integer default 99 , 'AdjacentTilesAvoidForest' boolean default 0 , 'MaximumAllowedAdjacentForest' integer default 99 , 'AdjacentTilesAvoidJungle' boolean default 0 , 'MaximumAllowedAdjacentJungle' integer default 99 , 'AdjacentTilesAvoidOasis' boolean default 0 , 'MaximumAllowedAdjacentOasis' integer default 99 , 'AdjacentTilesAvoidFloodPlains' boolean default 0 , 'MaximumAllowedAdjacentFloodPlains' integer default 99 , 'AdjacentTilesAvoidMarsh' boolean default 0 , 'MaximumAllowedAdjacentMarsh' integer default 99 , 'AdjacentTilesAvoidIce' boolean default 1 , 'MaximumAllowedAdjacentIce' integer default 0 , 'AdjacentTilesAvoidAtoll' boolean default 0 , 'MaximumAllowedAdjacentAtoll' integer default 99 , 'TileChangesMethodNumber' integer default '-1' , 'ChangeCoreTileToMountain' boolean default 0 , 'ChangeCoreTileToFlatland' boolean default 0 , 'ChangeCoreTileTerrainToGrass' boolean default 0 , 'ChangeCoreTileTerrainToPlains' boolean default 0 , 'SetAdjacentTilesToShallowWater' boolean default 0 );

CREATE TABLE Notifications ('ID' integer primary key autoincrement , 'NotificationType' text unique , 'Welcomeness' integer default 0 , 'Urgent' bool default 'false' );

CREATE TABLE PlayerColors ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'PrimaryColor' text  not null , 'SecondaryColor' text  not null , 'TextColor' text  not null , foreign key (PrimaryColor) references Colors(type), foreign key (SecondaryColor) references Colors(Type), foreign key (TextColor) references Colors(Type));

CREATE TABLE PlayerOptions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'Default' boolean default 0 );

CREATE TABLE Policies ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text default 'write a bug on this' , 'Civilopedia' text , 'Strategy' text , 'Help' text , 'PolicyBranchType' text default NULL , 'NumExtraBranches' integer default 0 , 'CultureCost' integer default 0 , 'GridX' integer default 0 , 'GridY' integer default 0 , 'Level' integer default 0 , 'PolicyCostModifier' integer default 0 , 'CulturePerCity' integer default 0 , 'CulturePerWonder' integer default 0 , 'CultureWonderMultiplier' integer default 0 , 'CulturePerTechResearched' integer default 0 , 'CultureImprovementChange' integer default 0 , 'CultureFromKills' integer default 0 , 'CultureFromBarbarianKills' integer default 0 , 'GoldFromKills' integer default 0 , 'EmbarkedExtraMoves' integer default 0 , 'AttackBonusTurns' integer default 0 , 'GoldenAgeTurns' integer default 0 , 'GoldenAgeMeterMod' integer default 0 , 'GoldenAgeDurationMod' integer default 0 , 'NumFreeTechs' integer default 0 , 'NumFreePolicies' integer default 0 , 'NumFreeGreatPeople' integer default 0 , 'MedianTechPercentChange' integer default 0 , 'StrategicResourceMod' integer default 0 , 'WonderProductionModifier' integer default 0 , 'BuildingProductionModifier' integer default 0 , 'GreatPeopleRateModifier' integer default 0 , 'GreatGeneralRateModifier' integer default 0 , 'GreatAdmiralRateModifier' integer default 0 , 'GreatWriterRateModifier' integer default 0 , 'GreatArtistRateModifier' integer default 0 , 'GreatMusicianRateModifier' integer default 0 , 'GreatMerchantRateModifier' integer default 0 , 'GreatScientistRateModifier' integer default 0 , 'DomesticGreatGeneralRateModifier' integer default 0 , 'ExtraHappiness' integer default 0 , 'ExtraHappinessPerCity' integer default 0 , 'UnhappinessMod' integer default 0 , 'CityCountUnhappinessMod' integer default 0 , 'OccupiedPopulationUnhappinessMod' integer default 0 , 'CapitalUnhappinessMod' integer default 0 , 'FreeExperience' integer default 0 , 'WorkerSpeedModifier' integer default 0 , 'AllFeatureProduction' integer default 0 , 'ImprovementCostModifier' integer default 0 , 'ImprovementUpgradeRateModifier' integer default 0 , 'SpecialistProductionModifier' integer default 0 , 'SpecialistUpgradeModifier' integer default 0 , 'MilitaryProductionModifier' integer default 0 , 'BaseFreeUnits' integer default 0 , 'BaseFreeMilitaryUnits' integer default 0 , 'FreeUnitsPopulationPercent' integer default 0 , 'FreeMilitaryUnitsPopulationPercent' integer default 0 , 'HappinessPerGarrisonedUnit' integer default 0 , 'CulturePerGarrisonedUnit' integer default 0 , 'HappinessPerTradeRoute' integer default 0 , 'HappinessPerXPopulation' integer default 0 , 'ExtraHappinessPerLuxury' integer default 0 , 'UnhappinessFromUnitsMod' integer default 0 , 'NumExtraBuilders' integer default 0 , 'PlotGoldCostMod' integer default 0 , 'PlotCultureCostModifier' integer default 0 , 'PlotCultureExponentModifier' integer default 0 , 'NumCitiesPolicyCostDiscount' integer default 0 , 'GarrisonedCityRangeStrikeModifier' integer default 0 , 'UnitPurchaseCostModifier' integer default 0 , 'BuildingPurchaseCostModifier' integer default 0 , 'CityConnectionTradeRouteGoldModifier' integer default 0 , 'TradeMissionGoldModifier' integer default 0 , 'FaithCostModifier' integer default 0 , 'CulturalPlunderMultiplier' integer default 0 , 'StealTechSlowerModifier' integer default 0 , 'StealTechFasterModifier' integer default 0 , 'CatchSpiesModifier' integer default 0 , 'GoldPerUnit' integer default 0 , 'GoldPerMilitaryUnit' integer default 0 , 'RouteGoldMaintenanceMod' integer default 0 , 'BuildingGoldMaintenanceMod' integer default 0 , 'UnitGoldMaintenanceMod' integer default 0 , 'UnitSupplyMod' integer default 0 , 'UnitUpgradeCostMod' integer default 0 , 'CityStrengthMod' integer default 0 , 'CityGrowthMod' integer default 0 , 'CapitalGrowthMod' integer default 0 , 'SettlerProductionModifier' integer default 0 , 'CapitalSettlerProductionModifier' integer default 0 , 'NewCityExtraPopulation' integer default 0 , 'FreeFoodBox' integer default 0 , 'HappyPerMilitaryUnit' integer default 0 , 'MilitaryFoodProduction' boolean default 0 , 'HappinessToCulture' integer default 0 , 'HappinessToScience' integer default 0 , 'NumCitiesFreeCultureBuilding' integer default 0 , 'NumCitiesFreeFoodBuilding' integer default 0 , 'HalfSpecialistUnhappiness' boolean default 0 , 'HalfSpecialistFood' boolean default 0 , 'MaxConscript' integer default 0 , 'UnitSightRangeChange' integer default 0 , 'WoundedUnitDamageMod' integer default 0 , 'BarbarianCombatBonus' integer default 0 , 'AlwaysSeeBarbCamps' boolean default 0 , 'RevealAllCapitals' boolean default 0 , 'FreeSpecialist' integer default 0 , 'ExpModifier' integer default 0 , 'ExpInBorderModifier' integer default 0 , 'MinorQuestFriendshipMod' integer default 0 , 'MinorGoldFriendshipMod' integer default 0 , 'MinorFriendshipMinimum' integer default 0 , 'MinorFriendshipDecayMod' integer default 0 , 'OtherPlayersMinorFriendshipDecayMod' integer default 0 , 'CityStateUnitFrequencyModifier' integer default 0 , 'CommonFoeTourismModifier' integer default 0 , 'LessHappyTourismModifier' integer default 0 , 'SharedIdeologyTourismModifier' integer default 0 , 'LandTradeRouteGoldChange' integer default 0 , 'SeaTradeRouteGoldChange' integer default 0 , 'SharedIdeologyTradeGoldChange' integer default 0 , 'RiggingElectionModifier' integer default 0 , 'MilitaryUnitGiftExtraInfluence' integer default 0 , 'ProtectedMinorPerTurnInfluence' integer default 0 , 'AfraidMinorPerTurnInfluence' integer default 0 , 'MinorBullyScoreModifier' integer default 0 , 'CityStateTradeChange' integer default 0 , 'ThemingBonusMultiplier' integer default 0 , 'InternalTradeRouteYieldModifier' integer default 0 , 'SharedReligionTourismModifier' integer default 0 , 'TradeRouteTourismModifier' integer default 0 , 'OpenBordersTourismModifier' integer default 0 , 'MinorGreatPeopleAllies' boolean default 0 , 'MinorScienceAllies' boolean default 0 , 'MinorResourceBonus' boolean default 0 , 'GarrisonFreeMaintenance' boolean default 0 , 'GoldenAgeCultureBonusDisabled' boolean default 0 , 'SecondReligionPantheon' boolean default 0 , 'AddReformationBelief' boolean default 0 , 'EnablesSSPartHurry' boolean default 0 , 'EnablesSSPartPurchase' boolean default 0 , 'AbleToAnnexCityStates' boolean default 0 , 'OneShot' boolean default 0 , 'IncludesOneShotFreeUnits' boolean default 0 , 'WeLoveTheKing' text default NULL , 'FreeBuildingOnConquest' text default NULL , 'TechPrereq' text default NULL , 'PortraitIndex' integer default 0 , 'IconAtlas' text default NULL , 'IconAtlasAchieved' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (Strategy) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (PolicyBranchType) references PolicyBranchTypes(Type), foreign key (FreeBuildingOnConquest) references Buildings(Type), foreign key (TechPrereq) references Technologies(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas), foreign key (IconAtlasAchieved) references IconTextureAtlases(Atlas));

CREATE TABLE PolicyBranchTypes ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'Strategy' text , 'Help' text , 'Title' text , 'EraPrereq' text default NULL , 'FreePolicy' text default NULL , 'FreeFinishingPolicy' text default NULL , 'FirstAdopterFreePolicies' int default 0 , 'SecondAdopterFreePolicies' int default 0 , 'PurchaseByLevel' boolean default 0 , 'LockedWithoutReligion' boolean default 0 , 'AIMutuallyExclusive' boolean default 0 , 'AIDelayNoReligion' boolean default 0 , 'AIDelayNoCulture' boolean default 0 , 'AIDelayNoCityStates' boolean default 0 , 'AIDelayNoScience' boolean default 0 , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (Strategy) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (Title) references Language_en_US(Tag), foreign key (EraPrereq) references Eras(Type), foreign key (FreePolicy) references Policies(Type), foreign key (FreeFinishingPolicy) references Policies(Type));

CREATE TABLE PolicyBranch_Disables ('PolicyBranchType' text , 'PolicyBranchDisable' text , foreign key (PolicyBranchType) references PolicyBranchTypes(Type), foreign key (PolicyBranchDisable) references PolicyBranchTypes(Type));

CREATE TABLE Policy_BuildingClassCultureChanges ('PolicyType' text , 'BuildingClassType' text , 'CultureChange' integer , foreign key (PolicyType) references Policies(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Policy_BuildingClassHappiness ('PolicyType' text , 'BuildingClassType' text , 'Happiness' integer , foreign key (PolicyType) references Policies(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Policy_BuildingClassProductionModifiers ('PolicyType' text , 'BuildingClassType' text , 'ProductionModifier' integer , foreign key (PolicyType) references Policies(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Policy_BuildingClassTourismModifiers ('PolicyType' text , 'BuildingClassType' text , 'TourismModifier' integer , foreign key (PolicyType) references Policies(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Policy_BuildingClassYieldChanges ('PolicyType' text , 'BuildingClassType' text , 'YieldType' text , 'YieldChange' integer , foreign key (PolicyType) references Policies(Type), foreign key (BuildingClassType) references BuildingClasses(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_BuildingClassYieldModifiers ('PolicyType' text , 'BuildingClassType' text , 'YieldType' text , 'YieldMod' integer , foreign key (PolicyType) references Policies(Type), foreign key (BuildingClassType) references BuildingClasses(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_CapitalYieldChanges ('PolicyType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_CapitalYieldModifiers ('PolicyType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_CapitalYieldPerPopChanges ('PolicyType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_CityYieldChanges ('PolicyType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_CoastalCityYieldChanges ('PolicyType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_Disables ('PolicyType' text , 'PolicyDisable' text , foreign key (PolicyType) references Policies(Type), foreign key (PolicyDisable) references Policies(Type));

CREATE TABLE Policy_Flavors ('PolicyType' text , 'FlavorType' text , 'Flavor' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Policy_FreeItems ('PolicyType' text , 'SetType' text  not null , 'MinItems' integer default 1 , 'MaxItems' integer default 1 , foreign key (PolicyType) references Policies(Type));

CREATE TABLE Policy_FreePromotionUnitCombats ('PolicyType' text , 'UnitCombatType' text , 'PromotionType' text , foreign key (PolicyType) references Policies(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type), foreign key (PromotionType) references UnitPromotions(Type));

CREATE TABLE Policy_FreePromotions ('PolicyType' text , 'PromotionType' text , foreign key (PolicyType) references Policies(Type), foreign key (PromotionType) references UnitPromotions(Type));

CREATE TABLE Policy_FreeUnitClasses ('PolicyType' text , 'UnitClassType' text , 'Count' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (UnitClassType) references UnitClasses(Type));

CREATE TABLE Policy_GreatWorkYieldChanges ('PolicyType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_HurryModifiers ('PolicyType' text , 'HurryType' text , 'HurryCostModifier' integer , foreign key (PolicyType) references Policies(Type), foreign key (HurryType) references HurryInfos(Type));

CREATE TABLE Policy_ImprovementCultureChanges ('PolicyType' text , 'ImprovementType' text , 'CultureChange' integer , foreign key (PolicyType) references Policies(Type), foreign key (ImprovementType) references Improvements(Type));

CREATE TABLE Policy_ImprovementYieldChanges ('PolicyType' text , 'ImprovementType' text , 'YieldType' text , 'Yield' integer , foreign key (PolicyType) references Policies(Type), foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_PrereqORPolicies ('PolicyType' text , 'PrereqPolicy' text , foreign key (PolicyType) references Policies(Type), foreign key (PrereqPolicy) references Policies(Type));

CREATE TABLE Policy_PrereqPolicies ('PolicyType' text , 'PrereqPolicy' text , foreign key (PolicyType) references Policies(Type), foreign key (PrereqPolicy) references Policies(Type));

CREATE TABLE Policy_SpecialistExtraYields ('PolicyType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Policy_TourismOnUnitCreation ('PolicyType' text , 'UnitClassType' text , 'Tourism' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (UnitClassType) references UnitClasses(Type));

CREATE TABLE Policy_UnitCombatFreeExperiences ('PolicyType' text , 'UnitCombatType' text , 'FreeExperience' integer , foreign key (PolicyType) references Policies(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type));

CREATE TABLE Policy_UnitCombatProductionModifiers ('PolicyType' text , 'UnitCombatType' text , 'ProductionModifier' integer , foreign key (PolicyType) references Policies(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type));

CREATE TABLE Policy_ValidSpecialists ('PolicyType' text , 'SpecialistType' text , foreign key (PolicyType) references Policies(Type), foreign key (SpecialistType) references Specialists(Type));

CREATE TABLE Policy_YieldModifiers ('PolicyType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (PolicyType) references Policies(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE PostDefines ('Name' text primary key , 'Key' text , 'Table' text );

CREATE TABLE Process_Flavors ('ProcessType' text , 'FlavorType' text , 'Flavor' integer  not null , foreign key (ProcessType) references Processes(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Process_ProductionYields ('ProcessType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (ProcessType) references Processes(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Processes ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'Strategy' text , 'TechPrereq' text , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (TechPrereq) references Technologies(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Project_Flavors ('ProjectType' text , 'FlavorType' text , 'Flavor' integer  not null , foreign key (ProjectType) references Projects(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Project_Prereqs ('ProjectType' text , 'PrereqProjectType' text , 'AmountNeeded' integer default 1 , foreign key (ProjectType) references Projects(Type), foreign key (PrereqProjectType) references Projects(Type));

CREATE TABLE Project_ResourceQuantityRequirements ('ProjectType' text , 'ResourceType' text , 'Quantity' integer  not null , foreign key (ProjectType) references Projects(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Project_VictoryThresholds ('ProjectType' text , 'VictoryType' text , 'Threshold' integer  not null , 'MinThreshold' integer default 0 , foreign key (ProjectType) references Projects(Type), foreign key (VictoryType) references Victories(Type));

CREATE TABLE Projects ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'Strategy' text , 'Help' text , 'Requirements' text , 'MaxGlobalInstances' integer default 0 , 'MaxTeamInstances' integer default 0 , 'Cost' integer default 0 , 'NukeInterception' integer default 0 , 'CultureBranchesRequired' integer default 0 , 'TechShare' integer default 0 , 'VictoryDelayPercent' integer default 0 , 'Spaceship' boolean default 0 , 'Religious' boolean default 0 , 'AllowsNukes' boolean default 0 , 'MovieDefineTag' text default NULL , 'VictoryPrereq' text default NULL , 'TechPrereq' text default NULL , 'EveryoneSpecialUnit' text default NULL , 'CreateSound' text default NULL , 'AnyonePrereqProject' text default NULL , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Regions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE Religions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'EarliestFoundDate' integer default '-1' , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , 'IconString' text , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE ReplayDataSets ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Name' text , 'Description' text );

CREATE TABLE ResolutionDecisions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , foreign key (Description) references Language_en_US(Tag));

CREATE TABLE Resolutions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'VoterDecision' text default NULL , 'ProposerDecision' text default NULL , 'TechPrereqAnyMember' text default NULL , 'AutomaticProposal' boolean default 0 , 'UniqueType' boolean default 0 , 'NoProposalByPlayer' boolean default 0 , 'QuorumPercent' integer default 0 , 'LeadersVoteBonusOnFail' integer default 0 , 'DiplomaticVictory' boolean default 0 , 'ChangeLeagueHost' boolean default 0 , 'OneTimeGold' integer default 0 , 'OneTimeGoldPercent' integer default 0 , 'RaiseCityStateInfluenceToNeutral' boolean default 0 , 'LeagueProjectEnabled' text default NULL , 'GoldPerTurn' integer default 0 , 'ResourceQuantity' integer default 0 , 'EmbargoCityStates' boolean default 0 , 'EmbargoPlayer' boolean default 0 , 'NoResourceHappiness' boolean default 0 , 'UnitMaintenanceGoldPercent' integer default 0 , 'MemberDiscoveredTechMod' integer default 0 , 'CulturePerWonder' integer default 0 , 'CulturePerNaturalWonder' integer default 0 , 'NoTrainingNuclearWeapons' boolean default 0 , 'VotesForFollowingReligion' integer default 0 , 'HolyCityTourism' integer default 0 , 'ReligionSpreadStrengthMod' integer default 0 , 'VotesForFollowingIdeology' integer default 0 , 'OtherIdeologyRebellionMod' integer default 0 , 'ArtsyGreatPersonRateMod' integer default 0 , 'ScienceyGreatPersonRateMod' integer default 0 , 'GreatPersonTileImprovementCulture' integer default 0 , 'LandmarkCulture' integer default 0 , foreign key (Description) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (VoterDecision) references ResolutionDecisions(Type), foreign key (ProposerDecision) references ResolutionDecisions(Type), foreign key (TechPrereqAnyMember) references Technologies(Type), foreign key (LeagueProjectEnabled) references LeagueProjects(Type));

CREATE TABLE ResourceClasses ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'UniqueRange' integer );

CREATE TABLE Resource_FeatureBooleans ('ResourceType' text , 'FeatureType' text , foreign key (ResourceType) references Resources(Type), foreign key (FeatureType) references Features(Type));

CREATE TABLE Resource_FeatureTerrainBooleans ('ResourceType' text , 'TerrainType' text , foreign key (ResourceType) references Resources(Type), foreign key (TerrainType) references Terrains(Type));

CREATE TABLE Resource_Flavors ('ResourceType' text , 'FlavorType' text , 'Flavor' integer default 0 , foreign key (ResourceType) references Resources(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Resource_QuantityTypes ('ResourceType' text , 'Quantity' integer  not null , foreign key (ResourceType) references Resources(Type));

CREATE TABLE Resource_TerrainBooleans ('ResourceType' text , 'TerrainType' text , foreign key (ResourceType) references Resources(Type), foreign key (TerrainType) references Terrains(Type));

CREATE TABLE Resource_YieldChanges ('ResourceType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (ResourceType) references Resources(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Resources ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'Help' text , 'ResourceClassType' text , 'ArtDefineTag' text , 'AltArtDefineTag' text , 'ArtDefineTagHeavy' text , 'AltArtDefineTagHeavy' text , 'TechReveal' text default NULL , 'PolicyReveal' text default NULL , 'TechCityTrade' text default NULL , 'TechObsolete' text default NULL , 'AIStopTradingEra' text default NULL , 'CivilizationType' text default NULL , 'Happiness' integer default 0 , 'WonderProductionMod' integer default 0 , 'WonderProductionModObsoleteEra' text default NULL , 'StartingResourceQuantity' integer default 0 , 'AITradeModifier' integer default 0 , 'AIObjective' integer default 0 , 'PlacementOrder' integer default 0 , 'ConstAppearance' integer default 0 , 'MinAreaSize' integer default 0 , 'MinLatitude' integer default 0 , 'MaxLatitude' integer default 0 , 'RandApp1' integer default 0 , 'RandApp2' integer default 0 , 'RandApp3' integer default 0 , 'RandApp4' integer default 0 , 'Player' integer default 0 , 'TilesPer' integer default 0 , 'MinLandPercent' integer default 0 , 'Unique' integer default 0 , 'GroupRange' integer default 0 , 'GroupRand' integer default 0 , 'ResourceUsage' integer default 0 , 'PresentOnAllValidPlots' boolean default 0 , 'Area' boolean default 0 , 'Hills' boolean default 0 , 'Flatlands' boolean default 0 , 'NoRiverSide' boolean default 0 , 'Normalize' boolean default 0 , 'OnlyMinorCivs' boolean default 0 , 'IconString' text , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (TechReveal) references Technologies(Type), foreign key (PolicyReveal) references Policies(Type), foreign key (TechCityTrade) references Technologies(Type), foreign key (TechObsolete) references Technologies(Type), foreign key (CivilizationType) references Civilizations(Type), foreign key (WonderProductionModObsoleteEra) references Eras(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Route_ResourceQuantityRequirements ('RouteType' text , 'ResourceType' text , 'Cost' integer  not null , foreign key (RouteType) references Routes(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Route_TechMovementChanges ('RouteType' text , 'TechType' text , 'MovementChange' integer  not null , foreign key (RouteType) references Routes(Type), foreign key (TechType) references Technologies(Type));

CREATE TABLE Route_Yields ('RouteType' text , 'YieldType' text , 'Yield' integer  not null , foreign key (RouteType) references Routes(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Routes ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'AdvancedStartCost' integer default 0 , 'Value' integer default 0 , 'Movement' integer default 0 , 'FlatMovement' integer default 0 , 'GoldMaintenance' integer default 0 , 'Industrial' boolean default 0 , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , 'Civilopedia' text , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE ScannedFiles("Path" TEXT NOT NULL PRIMARY KEY, "DateTime" INTEGER NOT NULL);

CREATE TABLE SeaLevels ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'SeaLevelChange' integer  not null );

CREATE TABLE Seasons ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text  not null );

CREATE TABLE SmallAwards ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'Notification' text , 'TeamNotification' text , 'NumVictoryPoints' integer default 0 , 'NumCities' integer default 0 , 'CityPopulation' integer default 0 );

CREATE TABLE SpecialUnit_CarrierUnitAI ('SpecialUnitType' text , 'UnitAIType' text , foreign key (SpecialUnitType) references SpecialUnits(Type));

CREATE TABLE SpecialUnit_ProductionTraits ('SpecialUnitType' text , 'TraitType' text , 'Trait' integer , foreign key (SpecialUnitType) references SpecialUnits(Type), foreign key (TraitType) references Traits(Type));

CREATE TABLE SpecialUnits ('ID' integer primary key autoincrement , 'Type' text , 'Description' text , 'Valid' boolean , 'CityLoad' boolean );

CREATE TABLE SpecialistFlavors ('SpecialistType' text , 'FlavorType' text , 'Flavor' integer , foreign key (SpecialistType) references Specialists(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE SpecialistYields ('SpecialistType' text , 'YieldType' text , 'Yield' integer , foreign key (SpecialistType) references Specialists(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Specialists ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'Civilopedia' text , 'Strategy' text , 'GreatPeopleTitle' text , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , 'Visible' boolean default 0 , 'Cost' integer default 0 , 'Experience' integer default 0 , 'GreatPeopleRateChange' integer default 0 , 'CulturePerTurn' integer default 0 , 'GreatPeopleUnitClass' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE TacticalMoves ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'OperationsCanRecruit' boolean default 1 , 'DominanceZoneMove' boolean default 0 , 'OffenseFlavorWeight' integer , 'DefenseFlavorWeight' integer , 'Priority' integer );

CREATE TABLE Technologies ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text default NULL , 'Civilopedia' text default NULL , 'Help' text default NULL , 'AIWeight' integer default 0 , 'AITradeModifier' integer default 0 , 'Cost' integer default 0 , 'AdvancedStartCost' integer default '-1' , 'Era' text default NULL , 'FirstFreeUnitClass' text default NULL , 'FeatureProductionModifier' integer default 0 , 'UnitFortificationModifier' integer default 0 , 'UnitBaseHealModifier' integer default 0 , 'WorkerSpeedModifier' integer default 0 , 'FirstFreeTechs' integer default 0 , 'EmbarkedMoveChange' integer default 0 , 'InternationalTradeRoutesChange' integer default 0 , 'InfluenceSpreadModifier' integer default 0 , 'ExtraVotesPerDiplomat' integer default 0 , 'EndsGame' boolean default 0 , 'AllowsEmbarking' boolean default 0 , 'AllowsDefensiveEmbarking' boolean default 0 , 'EmbarkedAllWaterPassage' boolean default 0 , 'AllowsBarbarianBoats' boolean default 0 , 'Repeat' boolean default 0 , 'Trade' boolean default 0 , 'Disable' boolean default 0 , 'GoodyTech' boolean default 0 , 'ExtraWaterSeeFrom' boolean default 0 , 'MapCentering' boolean default 0 , 'MapVisible' boolean default 0 , 'MapTrading' boolean default 0 , 'TechTrading' boolean default 0 , 'GoldTrading' boolean default 0 , 'AllowEmbassyTradingAllowed' boolean default 0 , 'OpenBordersTradingAllowed' boolean default 0 , 'DefensivePactTradingAllowed' boolean default 0 , 'ResearchAgreementTradingAllowed' boolean default 0 , 'TradeAgreementTradingAllowed' boolean default 0 , 'PermanentAllianceTradingAllowed' boolean default 0 , 'BridgeBuilding' boolean default 0 , 'WaterWork' boolean default 0 , 'TriggersArchaeologicalSites' boolean default 0 , 'AllowsWorldCongress' boolean default 0 , 'GridX' integer default 0 , 'GridY' integer default 0 , 'Quote' text default NULL , 'PortraitIndex' integer default '-1' , 'ScenarioTechButton' integer default '-1' , 'IconAtlas' text default NULL , 'AudioIntro' text default NULL , 'AudioIntroHeader' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Technology_DomainExtraMoves ('TechType' text , 'DomainType' text , 'Moves' integer , foreign key (TechType) references Technologies(Type), foreign key (DomainType) references Domains(Type));

CREATE TABLE Technology_Flavors ('TechType' text , 'FlavorType' text , 'Flavor' integer , foreign key (TechType) references Technologies(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Technology_FreePromotions ('TechType' text , 'PromotionType' text , foreign key (TechType) references Technologies(Type), foreign key (PromotionType) references UnitPromotions(Type));

CREATE TABLE Technology_ORPrereqTechs ('TechType' text , 'PrereqTech' text , foreign key (TechType) references Technologies(Type), foreign key (PrereqTech) references Technologies(Type));

CREATE TABLE Technology_PrereqTechs ('TechType' text , 'PrereqTech' text , foreign key (TechType) references Technologies(Type), foreign key (PrereqTech) references Technologies(Type));

CREATE TABLE Technology_TradeRouteDomainExtraRange ('TechType' text , 'DomainType' text , 'Range' integer , foreign key (TechType) references Technologies(Type), foreign key (DomainType) references Domains(Type));

CREATE TABLE Terrain_HillsYieldChanges ('TerrainType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (TerrainType) references Terrains(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Terrain_RiverYieldChanges ('TerrainType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (TerrainType) references Terrains(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Terrain_Yields ('TerrainType' text , 'YieldType' text , 'Yield' integer default 0 , foreign key (TerrainType) references Terrains(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Terrains ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'ArtDefineTag' text , 'Water' boolean default 0 , 'Impassable' boolean default 0 , 'Found' boolean default 0 , 'FoundCoast' boolean default 0 , 'FoundFreshWater' boolean default 0 , 'Movement' integer default 1 , 'SeeFrom' integer default 1 , 'SeeThrough' integer default 1 , 'BuildModifier' integer default 0 , 'Defense' integer default 0 , 'InfluenceCost' integer default 0 , 'Button' text , 'WorldSoundscapeAudioScript' text , 'GraphicalOnly' boolean default 0 , 'PortraitIndex' integer default '-1' , 'EffectTypeTag' text , 'IconAtlas' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Trades ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'InitialPercent' integer default 0 , 'AIWeightPercent' integer default 0 );

CREATE TABLE Trait_ExtraYieldThresholds ('TraitType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_FreePromotionUnitCombats ('TraitType' text , 'UnitCombatType' text , 'PromotionType' text , foreign key (TraitType) references Traits(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type), foreign key (PromotionType) references UnitPromotions(Type));

CREATE TABLE Trait_FreePromotions ('TraitType' text , 'PromotionType' text , foreign key (TraitType) references Traits(Type), foreign key (PromotionType) references UnitPromotions(Type));

CREATE TABLE Trait_FreeResourceFirstXCities ('TraitType' text , 'ResourceType' text , 'ResourceQuantity' integer , 'NumCities' integer , foreign key (TraitType) references Traits(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Trait_ImprovementYieldChanges ('TraitType' text , 'ImprovementType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (ImprovementType) references Improvements(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_MaintenanceModifierUnitCombats ('TraitType' text , 'UnitCombatType' text , 'MaintenanceModifier' int , foreign key (TraitType) references Traits(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type));

CREATE TABLE Trait_MovesChangeUnitCombats ('TraitType' text , 'UnitCombatType' text , 'MovesChange' int , foreign key (TraitType) references Traits(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type));

CREATE TABLE Trait_NoTrain ('TraitType' text , 'UnitClassType' text  not null , foreign key (TraitType) references Traits(Type), foreign key (UnitClassType) references UnitClasses(Type));

CREATE TABLE Trait_ResourceQuantityModifiers ('TraitType' text , 'ResourceType' text , 'ResourceQuantityModifier' integer default 0 , foreign key (TraitType) references Traits(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Trait_SpecialistYieldChanges ('TraitType' text , 'SpecialistType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (SpecialistType) references Specialists(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_Terrains ('TraitType' text , 'TerrainType' text , 'StrategicResourceQuantityModifier' integer default 0 , foreign key (TraitType) references Traits(Type));

CREATE TABLE Trait_UnimprovedFeatureYieldChanges ('TraitType' text , 'FeatureType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (FeatureType) references Features(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_YieldChanges ('TraitType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_YieldChangesIncomingTradeRoute ('TraitType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_YieldChangesNaturalWonder ('TraitType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_YieldChangesPerTradePartner ('TraitType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_YieldChangesStrategicResources ('TraitType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Trait_YieldModifiers ('TraitType' text , 'YieldType' text , 'Yield' integer , foreign key (TraitType) references Traits(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Traits ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'ShortDescription' text , 'LevelExperienceModifier' integer default 0 , 'GreatPeopleRateModifier' integer default 0 , 'GreatScientistRateModifier' integer default 0 , 'GreatGeneralRateModifier' integer default 0 , 'GreatGeneralExtraBonus' integer default 0 , 'GreatPersonGiftInfluence' integer default 0 , 'MaxGlobalBuildingProductionModifier' integer default 0 , 'MaxTeamBuildingProductionModifier' integer default 0 , 'MaxPlayerBuildingProductionModifier' integer default 0 , 'CityUnhappinessModifier' integer default 0 , 'PopulationUnhappinessModifier' integer default 0 , 'CityStateBonusModifier' integer default 0 , 'CityStateFriendshipModifier' integer default 0 , 'CityStateCombatModifier' integer default 0 , 'LandBarbarianConversionPercent' integer default 0 , 'LandBarbarianConversionExtraUnits' integer default 0 , 'SeaBarbarianConversionPercent' integer default 0 , 'LandUnitMaintenanceModifier' integer default 0 , 'NavalUnitMaintenanceModifier' integer default 0 , 'CapitalBuildingModifier' integer default 0 , 'PlotBuyCostModifier' integer default 0 , 'PlotCultureCostModifier' integer default 0 , 'CultureFromKills' integer default 0 , 'FaithFromKills' integer default 0 , 'CityCultureBonus' integer default 0 , 'CapitalThemingBonusModifier' integer default 0 , 'PolicyCostModifier' integer default 0 , 'CityConnectionTradeRouteChange' integer default 0 , 'WonderProductionModifier' integer default 0 , 'PlunderModifier' integer default 0 , 'ImprovementMaintenanceModifier' integer default 0 , 'GoldenAgeDurationModifier' integer default 0 , 'GoldenAgeMoveChange' integer default 0 , 'GoldenAgeCombatModifier' integer default 0 , 'GoldenAgeTourismModifier' integer default 0 , 'GoldenAgeGreatArtistRateModifier' integer default 0 , 'GoldenAgeGreatMusicianRateModifier' integer default 0 , 'GoldenAgeGreatWriterRateModifier' integer default 0 , 'ExtraEmbarkMoves' integer default 0 , 'NaturalWonderFirstFinderGold' integer default 0 , 'NaturalWonderSubsequentFinderGold' integer default 0 , 'NaturalWonderYieldModifier' integer default 0 , 'NaturalWonderHappinessModifier' integer default 0 , 'NearbyImprovementCombatBonus' integer default 0 , 'NearbyImprovementBonusRange' integer default 0 , 'CultureBuildingYieldChange' integer default 0 , 'CombatBonusVsHigherTech' integer default 0 , 'CombatBonusVsLargerCiv' integer default 0 , 'RazeSpeedModifier' integer default 0 , 'DOFGreatPersonModifier' integer default 0 , 'LuxuryHappinessRetention' integer default 0 , 'ExtraSpies' integer default 0 , 'UnresearchedTechBonusFromKills' integer default 0 , 'ExtraFoundedCityTerritoryClaimRange' integer default 0 , 'FreeSocialPoliciesPerEra' integer default 0 , 'NumTradeRoutesModifier' integer default 0 , 'TradeRouteResourceModifier' integer default 0 , 'UniqueLuxuryCities' integer default 0 , 'UniqueLuxuryQuantity' integer default 0 , 'WorkerSpeedModifier' integer default 0 , 'AfraidMinorPerTurnInfluence' integer default 0 , 'LandTradeRouteRangeBonus' integer default 0 , 'TradeReligionModifier' integer default 0 , 'TradeBuildingModifier' integer default 0 , 'FightWellDamaged' boolean default 0 , 'MoveFriendlyWoodsAsRoad' boolean default 0 , 'FasterAlongRiver' boolean default 0 , 'FasterInHills' boolean default 0 , 'EmbarkedAllWater' boolean default 0 , 'EmbarkedToLandFlatCost' boolean default 0 , 'NoHillsImprovementMaintenance' boolean default 0 , 'TechBoostFromCapitalScienceBuildings' boolean default 0 , 'StaysAliveZeroCities' boolean default 0 , 'FaithFromUnimprovedForest' boolean default 0 , 'BonusReligiousBelief' boolean default 0 , 'AbleToAnnexCityStates' boolean default 0 , 'CrossesMountainsAfterGreatGeneral' boolean default 0 , 'MayaCalendarBonuses' boolean default 0 , 'NoAnnexing' boolean default 0 , 'TechFromCityConquer' boolean default 0 , 'UniqueLuxuryRequiresNewArea' boolean default 0 , 'RiverTradeRoad' boolean default 0 , 'AngerFreeIntrusionOfCityStates' boolean default 0 , 'FreeUnit' text default NULL , 'FreeUnitPrereqTech' text default NULL , 'CombatBonusImprovement' text default NULL , 'FreeBuilding' text default NULL , 'FreeBuildingOnConquest' text default NULL , 'ObsoleteTech' text default NULL , 'PrereqTech' text default NULL , foreign key (Description) references Language_en_US(Tag), foreign key (ShortDescription) references Language_en_US(Tag), foreign key (FreeUnit) references UnitClasses(Type), foreign key (FreeUnitPrereqTech) references Technologies(Type), foreign key (CombatBonusImprovement) references Improvements(Type), foreign key (FreeBuilding) references Buildings(Type), foreign key (FreeBuildingOnConquest) references Buildings(Type), foreign key (ObsoleteTech) references Technologies(Type), foreign key (PrereqTech) references Technologies(Type));

CREATE TABLE TurnTimers ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'BaseTime' integer , 'CityResource' integer , 'UnitResource' integer , 'FirstTurnMultiplier' integer );

CREATE TABLE UnitAIInfos ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE UnitClasses ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'MaxGlobalInstances' integer default '-1' , 'MaxTeamInstances' integer default '-1' , 'MaxPlayerInstances' integer default '-1' , 'InstanceCostModifier' integer default 0 , 'DefaultUnit' text );

CREATE TABLE UnitCombatInfos ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text );

CREATE TABLE UnitGameplay2DScripts ('UnitType' text unique , 'SelectionSound' text , 'FirstSelectionSound' text , foreign key (UnitType) references Units(Type));

CREATE TABLE UnitPromotions ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'DisabledHelp' text , 'Button' text , 'PortraitIndex' integer default 9 , 'IconAtlas' text default 'ABILITY_ATLAS' , 'HotKey' text , 'HotKeyAlt' text , 'HotKeyPriority' integer default 0 , 'HotKeyPriorityAlt' integer default 0 , 'OrderPriority' integer default 0 , 'AltDown' boolean default 0 , 'AltDownAlt' boolean default 0 , 'ShiftDown' boolean default 0 , 'ShiftDownAlt' boolean default 0 , 'CtrlDown' boolean default 0 , 'CtrlDownAlt' boolean default 0 , 'Sound' text , 'CannotBeChosen' boolean default 0 , 'LostWithUpgrade' boolean default 0 , 'NotWithUpgrade' boolean default 0 , 'InstaHeal' boolean default 0 , 'Leader' boolean default 0 , 'Blitz' boolean default 0 , 'Amphib' boolean default 0 , 'River' boolean default 0 , 'EnemyRoute' boolean default 0 , 'RivalTerritory' boolean default 0 , 'MustSetUpToRangedAttack' boolean default 0 , 'RangedSupportFire' boolean default 0 , 'CanMoveAfterAttacking' boolean default 0 , 'AlwaysHeal' boolean default 0 , 'HealOutsideFriendly' boolean default 0 , 'HillsDoubleMove' boolean default 0 , 'RoughTerrainEndsTurn' boolean default 0 , 'IgnoreTerrainCost' boolean default 0 , 'HoveringUnit' boolean default 0 , 'FlatMovementCost' boolean default 0 , 'CanMoveImpassable' boolean default 0 , 'NoCapture' boolean default 0 , 'OnlyDefensive' boolean default 0 , 'NoDefensiveBonus' boolean default 0 , 'NukeImmune' boolean default 0 , 'HiddenNationality' boolean default 0 , 'AlwaysHostile' boolean default 0 , 'NoRevealMap' boolean default 0 , 'Recon' boolean default 0 , 'CanMoveAllTerrain' boolean default 0 , 'FreePillageMoves' boolean default 0 , 'AirSweepCapable' boolean default 0 , 'AllowsEmbarkation' boolean default 0 , 'EmbarkedAllWater' boolean default 0 , 'HealIfDestroyExcludesBarbarians' boolean default 0 , 'RangeAttackIgnoreLOS' boolean default 0 , 'CityAttackOnly' boolean default 0 , 'CaptureDefeatedEnemy' boolean default 0 , 'HealOnPillage' boolean default 0 , 'IgnoreGreatGeneralBenefit' boolean default 0 , 'IgnoreZOC' boolean default 0 , 'HasPostCombatPromotions' boolean default 0 , 'PostCombatPromotionsExclusive' boolean default 0 , 'RangedAttackModifier' integer default 0 , 'InterceptionCombatModifier' integer default 0 , 'InterceptionDefenseDamageModifier' integer default 0 , 'AirSweepCombatModifier' integer default 0 , 'ExtraAttacks' integer default 0 , 'ExtraNavalMovement' integer default 0 , 'VisibilityChange' integer default 0 , 'MovesChange' integer default 0 , 'MoveDiscountChange' integer default 0 , 'RangeChange' integer default 0 , 'InterceptChanceChange' integer default 0 , 'NumInterceptionChange' integer default 0 , 'EvasionChange' integer default 0 , 'CargoChange' integer default 0 , 'EnemyHealChange' integer default 0 , 'NeutralHealChange' integer default 0 , 'FriendlyHealChange' integer default 0 , 'SameTileHealChange' integer default 0 , 'AdjacentTileHealChange' integer default 0 , 'EnemyDamageChance' integer default 0 , 'NeutralDamageChance' integer default 0 , 'EnemyDamage' integer default 0 , 'NeutralDamage' integer default 0 , 'CombatPercent' integer default 0 , 'CityAttack' integer default 0 , 'CityDefense' integer default 0 , 'RangedDefenseMod' integer default 0 , 'HillsAttack' integer default 0 , 'HillsDefense' integer default 0 , 'OpenAttack' integer default 0 , 'OpenRangedAttackMod' integer default 0 , 'OpenDefense' integer default 0 , 'RoughAttack' integer default 0 , 'RoughRangedAttackMod' integer default 0 , 'RoughDefense' integer default 0 , 'AttackFortifiedMod' integer default 0 , 'AttackWoundedMod' integer default 0 , 'FlankAttackModifier' integer default 0 , 'NearbyEnemyCombatMod' integer default 0 , 'NearbyEnemyCombatRange' integer default 0 , 'UpgradeDiscount' integer default 0 , 'ExperiencePercent' integer default 0 , 'AdjacentMod' integer default 0 , 'AttackMod' integer default 0 , 'DefenseMod' integer default 0 , 'DropRange' integer default 0 , 'GreatGeneral' boolean default 0 , 'GreatAdmiral' boolean default 0 , 'GreatGeneralModifier' integer default 0 , 'GreatGeneralReceivesMovement' boolean default 0 , 'GreatGeneralCombatModifier' integer default 0 , 'FriendlyLandsModifier' integer default 0 , 'FriendlyLandsAttackModifier' integer default 0 , 'OutsideFriendlyLandsModifier' integer default 0 , 'HPHealedIfDestroyEnemy' integer default 0 , 'ExtraWithdrawal' integer default 0 , 'EmbarkExtraVisibility' integer default 0 , 'EmbarkDefenseModifier' integer default 0 , 'CapitalDefenseModifier' integer default 0 , 'CapitalDefenseFalloff' integer default 0 , 'CityAttackPlunderModifier' integer default 0 , 'ReligiousStrengthLossRivalTerritory' integer default 0 , 'TradeMissionInfluenceModifier' integer default 0 , 'TradeMissionGoldModifier' integer default 0 , 'GoldenAgeValueFromKills' integer default 0 , 'Sapper' boolean default 0 , 'HeavyCharge' boolean default 0 , 'LayerAnimationPath' text default NULL , 'TechPrereq' text default NULL , 'Invisible' text default NULL , 'SeeInvisible' text default NULL , 'PromotionPrereq' text default NULL , 'PromotionPrereqOr1' text default NULL , 'PromotionPrereqOr2' text default NULL , 'PromotionPrereqOr3' text default NULL , 'PromotionPrereqOr4' text default NULL , 'PromotionPrereqOr5' text default NULL , 'PromotionPrereqOr6' text default NULL , 'PromotionPrereqOr7' text default NULL , 'PromotionPrereqOr8' text default NULL , 'PromotionPrereqOr9' text default NULL , 'PediaType' text , 'PediaEntry' text , foreign key (Description) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (IconAtlas) references IconTextureAtlases(Atlas), foreign key (TechPrereq) references Technologies(Type), foreign key (Invisible) references InvisibleInfos(Type), foreign key (SeeInvisible) references InvisibleInfos(Type), foreign key (PromotionPrereq) references UnitPromotions(Type), foreign key (PromotionPrereqOr1) references UnitPromotions(Type), foreign key (PromotionPrereqOr2) references UnitPromotions(Type), foreign key (PromotionPrereqOr3) references UnitPromotions(Type), foreign key (PromotionPrereqOr4) references UnitPromotions(Type), foreign key (PromotionPrereqOr5) references UnitPromotions(Type), foreign key (PromotionPrereqOr6) references UnitPromotions(Type), foreign key (PromotionPrereqOr7) references UnitPromotions(Type), foreign key (PromotionPrereqOr8) references UnitPromotions(Type), foreign key (PromotionPrereqOr9) references UnitPromotions(Type), foreign key (PediaEntry) references Language_en_US(Tag));

CREATE TABLE UnitPromotions_CivilianUnitType ('PromotionType' text , 'UnitType' text , foreign key (PromotionType) references UnitPromotions(Type), foreign key (UnitType) references Units(Type));

CREATE TABLE UnitPromotions_Domains ('PromotionType' text , 'DomainType' text , 'Modifier' integer , 'PediaType' text , foreign key (PromotionType) references UnitPromotions(Type), foreign key (DomainType) references Domains(Type));

CREATE TABLE UnitPromotions_Features ('PromotionType' text , 'FeatureType' text , 'Attack' integer default 0 , 'Defense' integer default 0 , 'DoubleMove' boolean default 0 , 'Impassable' boolean default 0 , 'PassableTech' text , 'PediaType' text , foreign key (PromotionType) references UnitPromotions(Type), foreign key (FeatureType) references Features(Type), foreign key (PassableTech) references Technologies(Type));

CREATE TABLE UnitPromotions_PostCombatRandomPromotion ('PromotionType' text , 'NewPromotion' text , foreign key (PromotionType) references UnitPromotions(Type), foreign key (NewPromotion) references UnitPromotions(Type));

CREATE TABLE UnitPromotions_Terrains ('PromotionType' text , 'TerrainType' text , 'Attack' integer default 0 , 'Defense' integer default 0 , 'DoubleMove' boolean default 0 , 'Impassable' boolean default 0 , 'PassableTech' text , 'PediaType' text , foreign key (PromotionType) references UnitPromotions(Type), foreign key (TerrainType) references Terrains(Type), foreign key (PassableTech) references Technologies(Type));

CREATE TABLE UnitPromotions_UnitClasses ('PromotionType' text , 'UnitClassType' text , 'Modifier' integer , 'Attack' integer , 'Defense' integer , 'PediaType' text , foreign key (PromotionType) references UnitPromotions(Type), foreign key (UnitClassType) references UnitClasses(Type));

CREATE TABLE UnitPromotions_UnitCombatMods ('PromotionType' text , 'UnitCombatType' text , 'Modifier' integer , 'PediaType' text , foreign key (PromotionType) references UnitPromotions(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type));

CREATE TABLE UnitPromotions_UnitCombats ('PromotionType' text , 'UnitCombatType' text , 'PediaType' text , foreign key (PromotionType) references UnitPromotions(Type), foreign key (UnitCombatType) references UnitCombatInfos(Type));

CREATE TABLE Unit_AITypes ('UnitType' text , 'UnitAIType' text , foreign key (UnitType) references Units(Type), foreign key (UnitAIType) references UnitAIInfos(Type));

CREATE TABLE Unit_BuildingClassRequireds ('UnitType' text , 'BuildingClassType' text , foreign key (UnitType) references Units(Type), foreign key (BuildingClassType) references BuildingClasses(Type));

CREATE TABLE Unit_Buildings ('UnitType' text , 'BuildingType' text , foreign key (UnitType) references Units(Type), foreign key (BuildingType) references Buildings(Type));

CREATE TABLE Unit_Builds ('UnitType' text , 'BuildType' text , foreign key (UnitType) references Units(Type), foreign key (BuildType) references Builds(Type));

CREATE TABLE Unit_ClassUpgrades ('UnitType' text , 'UnitClassType' text , foreign key (UnitType) references Units(Type), foreign key (UnitClassType) references UnitClasses(Type));

CREATE TABLE Unit_Flavors ('UnitType' text , 'FlavorType' text , 'Flavor' integer  not null , foreign key (UnitType) references Units(Type), foreign key (FlavorType) references Flavors(Type));

CREATE TABLE Unit_FreePromotions ('UnitType' text , 'PromotionType' text , foreign key (UnitType) references Units(Type), foreign key (PromotionType) references UnitPromotions(Type));

CREATE TABLE Unit_GreatPersons ('UnitType' text , 'GreatPersonType' text , foreign key (UnitType) references Units(Type), foreign key (GreatPersonType) references Specialists(Type));

CREATE TABLE Unit_NotAITypes ('UnitType' text , 'UnitAIType' text , foreign key (UnitType) references Units(Type), foreign key (UnitAIType) references UnitAIInfos(Type));

CREATE TABLE Unit_ProductionModifierBuildings ('UnitType' text , 'BuildingType' text , 'ProductionModifier' integer , foreign key (UnitType) references Units(Type), foreign key (BuildingType) references Buildings(Type));

CREATE TABLE Unit_ProductionTraits ('UnitType' text , 'TraitType' text , 'Trait' integer , foreign key (UnitType) references Units(Type), foreign key (TraitType) references Traits(Type));

CREATE TABLE Unit_ResourceQuantityRequirements ('UnitType' text , 'ResourceType' text , 'Cost' integer default 1 , foreign key (UnitType) references Units(Type), foreign key (ResourceType) references Resources(Type));

CREATE TABLE Unit_TechTypes ('UnitType' text , 'TechType' text , foreign key (UnitType) references Units(Type), foreign key (TechType) references Technologies(Type));

CREATE TABLE Unit_UniqueNames ('UnitType' text , 'UniqueName' text  not null , 'GreatWorkType' text , foreign key (UnitType) references Units(Type), foreign key (UniqueName) references Language_en_US(Tag), foreign key (GreatWorkType) references GreatWorks(type));

CREATE TABLE Unit_YieldFromKills ('UnitType' text , 'YieldType' text , 'Yield' integer , foreign key (UnitType) references Units(Type), foreign key (YieldType) references Yields(Type));

CREATE TABLE Units ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Civilopedia' text , 'Strategy' text , 'Help' text , 'Requirements' text , 'Combat' integer default 0 , 'RangedCombat' integer default 0 , 'Cost' integer default 0 , 'FaithCost' integer default 0 , 'RequiresFaithPurchaseEnabled' boolean default 0 , 'PurchaseOnly' boolean default 0 , 'MoveAfterPurchase' boolean default 0 , 'Moves' integer default 0 , 'Immobile' boolean default 0 , 'Range' integer default 0 , 'BaseSightRange' integer default 2 , 'Class' text default NULL , 'Special' text default NULL , 'Capture' text default NULL , 'CombatClass' text default NULL , 'Domain' text default NULL , 'CivilianAttackPriority' text default NULL , 'DefaultUnitAI' text default NULL , 'Food' boolean default 0 , 'NoBadGoodies' boolean default 0 , 'RivalTerritory' boolean default 0 , 'MilitarySupport' boolean default 0 , 'MilitaryProduction' boolean default 0 , 'Pillage' boolean default 0 , 'PillagePrereqTech' text default NULL , 'Found' boolean default 0 , 'FoundAbroad' boolean default 0 , 'CultureBombRadius' integer default 0 , 'GoldenAgeTurns' integer default 0 , 'FreePolicies' integer default 0 , 'OneShotTourism' integer default 0 , 'OneShotTourismPercentOthers' integer default 0 , 'IgnoreBuildingDefense' boolean default 0 , 'PrereqResources' boolean default 0 , 'Mechanized' boolean default 0 , 'Suicide' boolean default 0 , 'CaptureWhileEmbarked' boolean default 0 , 'PrereqTech' text default NULL , 'ObsoleteTech' text default NULL , 'GoodyHutUpgradeUnitClass' text default NULL , 'HurryCostModifier' integer default 0 , 'AdvancedStartCost' integer default 0 , 'MinAreaSize' integer default '-1' , 'AirInterceptRange' integer default 0 , 'AirUnitCap' integer default 0 , 'NukeDamageLevel' integer default '-1' , 'WorkRate' integer default 0 , 'NumFreeTechs' integer default 0 , 'BaseBeakersTurnsToCount' integer default 0 , 'BaseCultureTurnsToCount' integer default 0 , 'RushBuilding' boolean default 0 , 'BaseHurry' integer default 0 , 'HurryMultiplier' integer default 0 , 'BaseGold' integer default 0 , 'NumGoldPerEra' integer default 0 , 'SpreadReligion' boolean default 0 , 'RemoveHeresy' boolean default 0 , 'ReligionSpreads' integer default 0 , 'ReligiousStrength' integer default 0 , 'FoundReligion' boolean default 0 , 'RequiresEnhancedReligion' boolean default 0 , 'ProhibitsSpread' boolean default 0 , 'CanBuyCityState' boolean default 0 , 'CombatLimit' integer default 100 , 'RangeAttackOnlyInDomain' boolean default 0 , 'RangeAttackIgnoreLOS' boolean default 0 , 'Trade' boolean default 0 , 'NumExoticGoods' integer default 0 , 'PolicyType' text default NULL , 'RangedCombatLimit' integer default 0 , 'XPValueAttack' integer default 0 , 'XPValueDefense' integer default 0 , 'SpecialCargo' text default NULL , 'DomainCargo' text default NULL , 'Conscription' integer default 0 , 'ExtraMaintenanceCost' integer default 0 , 'NoMaintenance' boolean default 0 , 'Unhappiness' integer default 0 , 'UnitArtInfo' text default NULL , 'UnitArtInfoCulturalVariation' boolean default 0 , 'UnitArtInfoEraVariation' boolean default 0 , 'ProjectPrereq' text default NULL , 'SpaceshipProject' text default NULL , 'LeaderPromotion' text default NULL , 'LeaderExperience' integer default 0 , 'DontShowYields' boolean default 0 , 'ShowInPedia' boolean default 1 , 'MoveRate' text default 'BIPED' , 'UnitFlagIconOffset' integer default 0 , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , 'UnitFlagAtlas' text default 'UNIT_FLAG_ATLAS' , foreign key (Description) references Language_en_US(Tag), foreign key (Civilopedia) references Language_en_US(Tag), foreign key (Strategy) references Language_en_US(Tag), foreign key (Help) references Language_en_US(Tag), foreign key (Class) references UnitClasses(Type), foreign key (Special) references SpecialUnits(Type), foreign key (Capture) references UnitClasses(Type), foreign key (CombatClass) references UnitCombatInfos(Type), foreign key (Domain) references Domains(Type), foreign key (DefaultUnitAI) references UnitAIInfos(Type), foreign key (PillagePrereqTech) references Technologies(Type), foreign key (PrereqTech) references Technologies(Type), foreign key (ObsoleteTech) references Technologies(Type), foreign key (GoodyHutUpgradeUnitClass) references UnitClasses(Type), foreign key (PolicyType) references Policies(Type), foreign key (SpecialCargo) references SpecialUnits(Type), foreign key (DomainCargo) references Domains(Type), foreign key (ProjectPrereq) references Projects(Type), foreign key (SpaceshipProject) references Projects(Type), foreign key (LeaderPromotion) references UnitPromotions(Type), foreign key (MoveRate) references MovementRates(Type), foreign key (IconAtlas) references IconTextureAtlases(Atlas), foreign key (UnitFlagAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Victories ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'VictoryStatement' text , 'VictoryBackground' text , 'Civilopedia' text , 'WinsGame' boolean default 0 , 'TargetScore' boolean default 0 , 'EndScore' boolean default 0 , 'Conquest' boolean default 0 , 'Influential' boolean default 0 , 'DiploVote' boolean default 0 , 'Permanent' boolean default 0 , 'ReligionInAllCities' boolean default 0 , 'FindAllNaturalWonders' boolean default 0 , 'PopulationPercentLead' integer default 0 , 'LandPercent' integer default 0 , 'MinLandPercent' integer default 0 , 'NumCultureCities' integer default 0 , 'TotalCultureRatio' integer default 0 , 'VictoryDelayTurns' integer default 0 , 'VictoryMovie' text , 'CityCulture' text default NULL , 'Audio' text default NULL );

CREATE TABLE VictoryPointAwards ('VictoryType' text , 'VictoryPoints' integer  not null , foreign key (VictoryType) references Victories(Type));

CREATE TABLE VoteSources ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'PopupText' text , 'SecretaryGeneralText' text , 'VoteInterval' integer , 'FreeSpecialist' text default NULL , 'Policy' text default NULL );

CREATE TABLE Vote_DiploVotes ('VoteType' text , 'DiploVoteType' text , foreign key (VoteType) references Votes(Type));

CREATE TABLE Votes ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'PopulationThreshold' integer default 0 , 'MinVoters' integer default 0 , 'CityVoting' boolean default 0 , 'CivVoting' boolean default 0 , 'SecretaryGeneral' boolean default 0 , 'Victory' boolean default 0 , 'FreeTrade' boolean default 0 , 'NoNukes' boolean default 0 , 'DefensivePact' boolean default 0 , 'OpenBorders' boolean default 0 , 'ForcePeace' boolean default 0 , 'ForceNoTrade' boolean default 0 , 'ForceWar' boolean default 0 , 'AssignCity' boolean default 0 );

CREATE TABLE Worlds ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'Help' text , 'DefaultPlayers' integer , 'DefaultMinorCivs' integer , 'FogTilesPerBarbarianCamp' integer , 'NumNaturalWonders' integer , 'UnitNameModifier' integer , 'TargetNumCities' integer , 'NumFreeBuildingResources' integer , 'BuildingClassPrereqModifier' integer , 'MaxConscriptModifier' integer , 'GridWidth' integer , 'GridHeight' integer , 'MaxActiveReligions' integer , 'TerrainGrainChange' integer , 'FeatureGrainChange' integer , 'ResearchPercent' integer , 'NumCitiesUnhappinessPercent' integer , 'NumCitiesPolicyCostMod' integer , 'NumCitiesTechCostMod' integer , 'AdvancedStartPointsMod' integer , 'EstimatedNumCities' integer , 'PortraitIndex' integer default '-1' , 'IconAtlas' text default NULL , foreign key (IconAtlas) references IconTextureAtlases(Atlas));

CREATE TABLE Yields ('ID' integer primary key autoincrement , 'Type' text  not null unique , 'Description' text , 'IconString' text , 'HillsChange' integer default 0 , 'MountainChange' integer default 0 , 'LakeChange' integer default 0 , 'CityChange' integer default 0 , 'PopulationChangeOffset' integer default 0 , 'PopulationChangeDivisor' integer default 0 , 'MinCity' integer , 'GoldenAgeYield' integer default 0 , 'GoldenAgeYieldThreshold' integer default 0 , 'GoldenAgeYieldMod' integer default 0 , 'AIWeightPercent' integer );

CREATE INDEX 'Diplomacy_ResponsesIndex' on Diplomacy_Responses (LeaderType ASC, ResponseType ASC);

CREATE INDEX 'IconTextureAtlases_Index' on IconTextureAtlases (Atlas, IconSize);

CREATE TRIGGER OnDeleteMapScript AFTER DELETE ON MapScripts BEGIN
	DELETE FROM MapScriptOptionPossibleValues WHERE FileName = old.FileName;
	DELETE FROM MapScriptOptions WHERE FileName = old.FileName;
	DELETE FROM MApScriptRequiredDLC WHERE FileName = old.FileName;
END;
