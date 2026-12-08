import { isStaff } from "../guild/access.js";
import { MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { finishTournament, getActiveTournamentState, startTournamentVote } from "./tournaments.js";
import { TOURNAMENTS } from "../../roleConfig.js";

export async function tournamentNext(interaction) {
  const member = await interaction.guild.members.fetch(interaction.user.id);
  if (!isStaff(member)) return interaction.reply({ content: "❌ Only Ashen staff can advance tournament rounds.", flags: MessageFlags.Ephemeral });
  const state = await getActiveTournamentState();
  if (!state || state.phase !== "battle") return interaction.reply({ content: "❌ There isn't a battle waiting for the next vote right now.", flags: MessageFlags.Ephemeral });
  const tournament = TOURNAMENTS[state.tournament];
  if (state.round >= tournament.rounds) return interaction.reply({ content: "Round 4 is already complete. Use Finish Tournament after the final battle.", flags: MessageFlags.Ephemeral });
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const opened = await startTournamentVote(state, interaction.user.id);
  return interaction.editReply(opened
    ? `✅ Round ${state.round + 1} voting opened.`
    : "Tournament state changed before your request could be applied.");
}

export async function tournamentFinish(interaction) {
  const member = await interaction.guild.members.fetch(interaction.user.id);
  if (!isStaff(member)) return interaction.reply({ content: "❌ Only Ashen staff can finish Tournament Mode.", flags: MessageFlags.Ephemeral });
  const state = await getActiveTournamentState();
  if (!state) return interaction.reply({ content: "❌ No active tournament.", flags: MessageFlags.Ephemeral });
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const finished = await finishTournament(state);
  return interaction.editReply(finished
    ? "Tournament closed. The War Board has returned to the standard schedule."
    : "Tournament state changed before your request could be applied.");
}

export async function tournamentOverride(interaction) {
  const member = await interaction.guild.members.fetch(interaction.user.id);
  if (!isStaff(member)) return interaction.reply({content:"Staff only.",flags:MessageFlags.Ephemeral});
  const state = await getActiveTournamentState();
  if (!state) return interaction.reply({content:"No active tournament.",flags:MessageFlags.Ephemeral});
  const token = [state.tournament, state.round, state.phase, new Date(state.updated_at).getTime()].join(":");
  const buttons = [];
  if (state.phase === "battle") {
    for (let round = state.round + 1; round <= TOURNAMENTS[state.tournament].rounds; round++) {
      buttons.push(new ButtonBuilder().setCustomId("tourney_override:"+token+":"+round).setLabel("Open Vote "+round).setStyle(ButtonStyle.Primary));
    }
  }
  buttons.push(new ButtonBuilder().setCustomId("tourney_override:"+token+":finish").setLabel("Confirm End Tournament").setStyle(ButtonStyle.Danger));
  return interaction.reply({content:"Staff override: open a later vote to bypass missed rounds, or confirm ending the tournament now. Skipped votes will not be opened.",components:[new ActionRowBuilder().addComponents(buttons)],flags:MessageFlags.Ephemeral});
}

export async function tournamentOverrideAction(interaction) {
  const member = await interaction.guild.members.fetch(interaction.user.id);
  if (!isStaff(member)) return interaction.reply({content:"Staff only.",flags:MessageFlags.Ephemeral});
  const state = await getActiveTournamentState();
  const [, tournament, round, phase, updated, action] = interaction.customId.split(":");
  if (!state || state.tournament !== tournament || String(state.round) !== round || state.phase !== phase || String(new Date(state.updated_at).getTime()) !== updated) {
    return interaction.update({content:"Tournament changed. Reopen Staff Override.",components:[]});
  }
  await interaction.deferUpdate();
  const ok = action === "finish" ? await finishTournament(state) : await startTournamentVote(state, interaction.user.id, Number(action));
  return interaction.editReply({content:ok ? (action === "finish" ? "Tournament closed." : "Vote "+action+" opened; intervening votes bypassed.") : "Tournament changed. Reopen Staff Override.",components:[]});
}
